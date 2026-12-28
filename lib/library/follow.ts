import { bankFull } from "@/lib/library/full";
import { putJoined, useQuestionLibrary } from "@/lib/questions/library";
import type { FollowRequest, FollowResponse, SharedBank, Sharing } from "./bank-code";
import { useSyncState } from "./state";

const post = (path: string, body: object, signal: AbortSignal = AbortSignal.timeout(10_000)) =>
  fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });

/** 查不到的原因，直接給老師看 */
export class BankCodeError extends Error {}

/** 用代碼查一份題庫；查不到丟 BankCodeError */
export async function lookUpBank(code: string): Promise<SharedBank> {
  const own = Object.entries(useSyncState.getState().sharing.banks).find(([, bank]) => bank.code === code);
  if (own) throw new BankCodeError("這是你自己的題庫，已經在清單裡了");
  const res = await post("/api/bank-codes", { code }).catch(() => null);
  if (res?.status === 404) throw new BankCodeError("找不到這個代碼，可能打錯了，或作者停止分享");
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

/** 開關分享，或改分享時顯示的名字 */
export async function changeSharing(change: { bankId: string; open: boolean } | { author: string }) {
  const res = await post("/api/library/sharing", { userId: useSyncState.getState().user?.id, ...change });
  if (!res.ok) throw new Error(String(res.status));
  useSyncState.setState({ sharing: (await res.json()) as Sharing });
}
