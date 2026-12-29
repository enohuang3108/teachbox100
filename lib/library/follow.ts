import { forgetKept } from "./public-client";
import { toast } from "sonner";
import { bankFull } from "@/lib/library/full";
import { putJoined, useQuestionLibrary } from "@/lib/questions/library";
import type { BankPage, FollowRequest, FollowResponse, PlayRequest, SharedBank, Sharing } from "./bank-code";
import { notePlay } from "./my-plays";
import { newer, useSyncState } from "./state";

const post = (path: string, body: object, signal: AbortSignal = AbortSignal.timeout(10_000)) =>
  fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });

/** 查不到的原因，直接給老師看 */
export class BankCodeError extends Error {
  /** 沒有這個代碼，不是暫時查不到 */
  constructor(message: string, readonly missing = false) {
    super(message);
  }
}

/** 用代碼查整份題庫；查不到丟 BankCodeError */
export const lookUpBank = (code: string) => read<SharedBank>(code);
/** 預覽用：從第幾題開始的一批 */
export const previewBank = (code: string, from: number) => read<BankPage>(code, from);

async function read<T>(code: string, from?: number): Promise<T> {
  const own = Object.entries(useSyncState.getState().sharing.banks).find(([, bank]) => bank.code === code);
  if (own) throw new BankCodeError("這是你自己的題庫，已經在清單裡了");
  const res = await post("/api/bank-codes", { code, from }).catch(() => null);
  if (res?.status === 404) throw new BankCodeError("找不到這個代碼，可能打錯了，或作者已經收回", true);
  if (res?.status === 410) throw new BankCodeError("這份題庫已下架");
  if (res?.status === 429) throw new BankCodeError("查太多次了，請稍後再試");
  if (!res?.ok) throw new BankCodeError("暫時查不到，請稍後再試");
  return res.json();
}

/** 加入清單，回傳 id 讓遊戲選用；已經加過就換成最新的。滿 50 份時說明並回 null */
export function joinBank(bank: SharedBank) {
  if (!useQuestionLibrary.getState().banks.some((b) => b.id === bank.id) && bankFull()) return null;
  putJoined(bank);
  return bank.id;
}

function apply(answers: FollowResponse["banks"]) {
  for (const answer of answers) {
    const { banks } = useQuestionLibrary.getState();
    const mine = banks.find((b) => b.id === answer.id);
    // 等回應的時候刪掉了，或換了帳號
    if (!mine?.from) continue;
    // 只有伺服器明白說下架才拿掉；查不到、連不上都留著
    if (answer.state === "removed") {
      takeDown([mine.id]);
      continue;
    }
    if (answer.state === "new") {
      if (answer.bank.version > mine.from.version) putJoined(answer.bank);
      continue;
    }
    const closed = answer.state === "closed";
    const author = answer.state === "same" ? answer.author : mine.from.author;
    if (closed === !!mine.from.closed && author === mine.from.author) continue;
    const from = { code: mine.from.code, version: mine.from.version, author, ...(closed && { closed }) };
    useQuestionLibrary.setState({ banks: banks.map((b) => (b === mine ? { ...b, from, updatedAt: Date.now() } : b)) });
  }
}

/** 管理者下架的從清單拿掉並說一次。選了它的遊戲會改用示範題庫 */
export function takeDown(ids: string[]) {
  const { banks, removeBank } = useQuestionLibrary.getState();
  for (const { id, title } of banks) {
    if (!ids.includes(id)) continue;
    removeBank(id);
    toast.warning(`「${title}」已下架，從你的題庫移除了`, { duration: 10_000 });
  }
}

let running: Promise<void> | null = null;
let stop = new AbortController();
/**
 * 加入的題庫換成作者的最新版。沒網路、超過 ms 沒回應就留著上次那份，不丟錯。
 * 逾時是真的取消：開局之後才回來的新版不能換掉這一局的題目。
 */
export function refreshJoined(ms = 10_000): Promise<void> {
  if (!running) {
    stop = new AbortController();
    // 清掉要排在存起來之後：沒有東西要問時，ask 會在這一行就跑完
    running = ask(stop.signal).finally(() => (running = null));
  }
  const timer = setTimeout(() => stop.abort(), ms);
  return running.finally(() => clearTimeout(timer));
}

async function ask(signal: AbortSignal) {
  let left: FollowRequest["banks"] = useQuestionLibrary.getState().banks.flatMap(({ id, from }) => (from ? [{ id, code: from.code, version: from.version }] : []));
  try {
    while (left.length) {
      const res = await post("/api/bank-codes", { banks: left }, signal);
      if (!res.ok) return;
      const { banks, next } = (await res.json()) as FollowResponse;
      apply(banks);
      if (!next) return;
      left = left.slice(next);
    }
  } catch {
    // 上次那份還在，照樣能玩
  }
}

/** 用老師的題庫開始了一局：這台記一次，共享中的再告訴伺服器。送出就不管了，不能讓開始變慢；沒網路就少算一局 */
export function countPlay(bankId: string | null) {
  const { sharing } = useSyncState.getState();
  const bank = useQuestionLibrary.getState().banks.find((b) => b.id === bankId);
  if (!bank || !notePlay(bank.id)) return;
  const player = sharing.player || undefined;
  const own = sharing.banks[bank.id];
  const play: PlayRequest | null = bank.from ? (bank.from.closed ? null : { id: bank.id, code: bank.from.code, player }) : own?.open && player ? { code: own.code, player } : null;
  if (play) void fetch("/api/bank-codes/play", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(play) }).catch(() => {});
}

/** 切換一份要不要共享、改預設，或改顯示的名字。有沒有真的共享看回來的狀態：伺服器會再判斷一次 */
export async function changeSharing(change: { bankId: string; open: boolean; names?: string[] } | { byDefault: boolean } | { author: string }) {
  const res = await post("/api/library/sharing", { userId: useSyncState.getState().user?.id, ...change });
  if (!res.ok) throw new Error(String(res.status));
  const sharing = (await res.json()) as Sharing;
  forgetKept();
  // 存的時候選過只有自己，現在改成共享：不拿掉的話，下次改題目又會變回去
  if ("bankId" in change && change.open) useQuestionLibrary.setState((s) => ({ banks: s.banks.map((b) => (b.id === change.bankId && b.private ? { ...b, private: undefined, updatedAt: newer(b.updatedAt) } : b)) }));
  useSyncState.setState({ sharing });
  return sharing;
}
