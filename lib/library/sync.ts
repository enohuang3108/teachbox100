import { useQuestionLibrary, type SavedBank } from "@/lib/questions/library";
import { useRosterLibrary, type Roster } from "@/lib/rosters/library";
import { toast } from "sonner";
import { keyOf, type Change, type DevicePlays, type Kind, type SyncResponse } from "./items";
import type { Sharing } from "./bank-code";
import { changeSharing, takeDown } from "./follow";
import { landed, resetPlays, takePlays, useBankPlays } from "./my-plays";
import { NOBODY, useSync, useSyncState } from "./state";

/** 一次送多少；伺服器一包收 2 MB */
const BATCH_BYTES = 500_000;
const DEBOUNCE = 3_000;
/** 沒有登入時的題庫與名單，登出後放回來 */
const GUEST = "library-guest";
/**
 * 換人用這台裝置時留下來的，其他全部清掉：工具設定裡到處都可能有學生的名字（名單、隊名、骰面、檢討題目）。
 * 列「留」不列「清」，以後新增的設定預設就會清掉。
 */
const KEEP = new Set([GUEST, "library-sync", "question-banks", "class-rosters", "question-speech", "noise-meter", "practiceSound", "home-theme", "offline-assets-version", "buzz-uid"]);

/** 名單排前面：分好幾包送時，伺服器要先有名單，才認得出題庫裡的學生姓名、不會先共享出去 */
export const local = (): Change[] => [
  ...useRosterLibrary.getState().rosters.map((data) => ({ kind: "roster" as const, id: data.id, updatedAt: data.updatedAt, data })),
  ...useQuestionLibrary.getState().banks.map((data) => ({ kind: "bank" as const, id: data.id, updatedAt: data.updatedAt, data })),
];

/** 還沒告訴雲端的改動 */
export function pending(items: Change[], known: Record<string, number>, removed: Record<string, number>): Change[] {
  const alive = new Set(items.map(keyOf));
  return [
    ...items.filter((item) => known[keyOf(item)] !== item.updatedAt),
    ...Object.entries(removed)
      .filter(([key]) => !alive.has(key))
      .map(([key, updatedAt]) => ({ kind: key.slice(0, key.indexOf(":")) as Kind, id: key.slice(key.indexOf(":") + 1), updatedAt, data: null })),
  ];
}

/** 分成幾包；至少一包，沒有改動也要問有沒有新的 */
export function batches(changes: Change[], limit = BATCH_BYTES): Change[][] {
  const out: Change[][] = [[]];
  let size = 0;
  for (const change of changes) {
    const bytes = JSON.stringify(change).length;
    if (out.at(-1)!.length && (size + bytes > limit || out.at(-1)!.length >= 100)) {
      out.push([]);
      size = 0;
    }
    out.at(-1)!.push(change);
    size += bytes;
  }
  return out;
}

/** 雲端送來的併進這台：等回應的時候又改過的，留這台比較新的 */
export function merge<T extends { id: string; updatedAt: number }>(mine: T[], kind: Kind, incoming: Change[]): T[] {
  const news = new Map(incoming.filter((c) => c.kind === kind).map((c) => [c.id, c]));
  if (!news.size) return mine;
  const kept = mine.flatMap((item) => {
    const change = news.get(item.id);
    if (!change || item.updatedAt > change.updatedAt) return [item];
    return change.data ? [change.data as unknown as T] : [];
  });
  const ids = new Set(mine.map((item) => item.id));
  return [...kept, ...[...news.values()].filter((c) => c.data && !ids.has(c.id)).map((c) => c.data as unknown as T)];
}

function apply(sent: Change[], { items, cursor, rejected, sharing, takenDown }: SyncResponse) {
  // 先拿掉再併：併進來的刪除紀錄沒有原因，老師只會看到它不見了
  if (takenDown?.length) takeDown(takenDown);
  tellPulled(useSyncState.getState().sharing, sharing);
  const skip = new Set([...rejected, ...items.map(keyOf)]);
  useSyncState.setState((s) => {
    const known = { ...s.known };
    const removed = { ...s.removed };
    for (const change of [...sent.filter((c) => !skip.has(keyOf(c))), ...items]) {
      const key = keyOf(change);
      if (change.data) known[key] = change.updatedAt;
      else delete known[key];
      // 送出去之後又刪了一次的，留著下次再送
      if ((removed[key] ?? 0) <= change.updatedAt) delete removed[key];
    }
    return { cursor, known, removed, sharing: sharing ?? s.sharing };
  });
  useQuestionLibrary.setState((s) => ({ banks: merge<SavedBank>(s.banks, "bank", items).sort((a, b) => b.updatedAt - a.updatedAt) }));
  useRosterLibrary.setState((s) => ({ rosters: merge<Roster>(s.rosters, "roster", items) }));
}

/** 原本共享中、改完出現學生姓名而收回的：馬上說，不能等老師自己發現 */
function tellPulled(before: Sharing, after: Sharing | undefined) {
  for (const { id, title } of useQuestionLibrary.getState().banks)
    if (before.banks[id]?.open && after?.banks[id]?.reason === "names") toast.warning(`「${title}」有學生姓名，已改成只有自己`, { duration: 10_000 });
}

class SignedOut extends Error {}
class OtherAccount extends Error {}

async function call(userId: string | null, cursor: number, changes: Change[], plays?: DevicePlays): Promise<SyncResponse> {
  const res = await fetch("/api/library", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId, cursor, changes, plays }) });
  if (res.status === 401) throw new SignedOut();
  if (res.status === 409) throw new OtherAccount();
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

async function round() {
  const { known, removed, user } = useSyncState.getState();
  if (!user) return;
  let over = 0;
  // 跟著第一包走，不為了次數多送一次；題庫也不會因為玩了一局就重存
  let plays = takePlays(useQuestionLibrary.getState().banks.map((b) => b.id));
  for (const changes of batches(pending(local(), known, removed))) {
    let sent = changes;
    for (;;) {
      const answer = await call(user.id, useSyncState.getState().cursor, sent, plays);
      // 等回應的時候別的分頁登出或換了帳號：這份不是給現在這些資料的
      if (useSyncState.getState().user?.id !== user.id) return;
      apply(sent, answer);
      landed(plays, answer.sharing?.mine);
      plays = undefined;
      over += answer.rejected.length;
      if (!answer.more) break;
      sent = [];
    }
  }
  useSync.setState({ over });
}

let running: Promise<void> | null = null;
/** 同時只跑一個；跑的時候又改了，跑完由下一次 debounce 接手 */
export function sync(): Promise<void> {
  if (!useSyncState.getState().user) return Promise.resolve();
  return (running ??= (async () => {
    useSync.setState({ status: "syncing" });
    try {
      // 記得雲端有、這台卻不見了，又不是老師刪的：從頭再拿一次
      const here = new Set(local().map(keyOf));
      const { known, removed } = useSyncState.getState();
      if (Object.keys(known).some((key) => !here.has(key) && !(key in removed))) useSyncState.setState({ cursor: 0, known: {} });
      await round();
      useSync.setState({ status: "idle" });
    } catch (error) {
      if (error instanceof OtherAccount) return void arrive();
      useSync.setState({ status: error instanceof SignedOut ? "expired" : "failed" });
    } finally {
      running = null;
      // 送的時候又改了：再排一次。超過份數上限的一直都在，不算
      if (useSync.getState().status === "idle" && unsynced() > useSync.getState().over) timer = setTimeout(sync, DEBOUNCE);
    }
  })());
}

export const unsynced = () => {
  const { known, removed } = useSyncState.getState();
  return pending(local(), known, removed).length;
};

let timer: ReturnType<typeof setTimeout> | undefined;
let watching = false;
let last = 0;
/** 用到題庫或名單的頁面掛上來時叫：先同步一次，之後改完停 3 秒就存 */
export function watch() {
  if (location.search.includes("signed-in")) {
    history.replaceState(null, "", location.pathname + location.hash);
    void arrive();
  } else if (Date.now() - last > 60_000) {
    last = Date.now();
    void sync();
  }
  if (watching) return;
  watching = true;
  const later = () => {
    if (!useSyncState.getState().user || !unsynced()) return;
    clearTimeout(timer);
    timer = setTimeout(sync, DEBOUNCE);
  };
  useQuestionLibrary.subscribe(later);
  useRosterLibrary.subscribe(later);
  window.addEventListener("online", later);
  // 改完馬上關掉分頁：來得及就送，來不及下次打開會補
  document.addEventListener("visibilitychange", () => document.hidden && unsynced() && void sync());
}

/** 去 Google 登入，回到現在這一頁 */
export async function signIn() {
  const back = `${location.pathname}?signed-in=1`;
  const res = await fetch("/api/auth/sign-in/social", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider: "google", callbackURL: back, errorCallbackURL: location.pathname }) });
  const { url } = (await res.json()) as { url?: string };
  if (!res.ok || !url) throw new Error("sign-in unavailable");
  location.assign(url);
}

/** 剛從 Google 回來。user 還沒寫進去之前，這台的東西一筆都不會送出去 */
async function arrive() {
  useSync.setState({ status: "syncing" });
  try {
    const { user, sharing } = await call(null, 0, []);
    const before = useSyncState.getState().user;
    if (before?.id === user.id) {
      useSync.setState({ status: "idle" });
      return void sync();
    }
    // 上一位老師沒登出就換人：先把他的東西清乾淨，重新載入再當成剛登入
    if (before) {
      await wipe([], []);
      return location.replace(`${location.pathname}?signed-in=1`);
    }
    useSync.setState({ status: "idle" });
    const banks = useQuestionLibrary.getState().banks.length;
    const rosters = useRosterLibrary.getState().rosters.length;
    arrived = user;
    // 還沒問過要不要共享的，這台沒有東西也要問：不能讓題庫默默公開
    if (banks || rosters || sharing?.byDefault === null) useSync.setState({ asking: { banks, rosters, byDefault: sharing?.byDefault ?? true } });
    else join(true);
  } catch (error) {
    useSync.setState({ status: error instanceof SignedOut ? "expired" : "failed" });
  }
}
let arrived: SyncResponse["user"] | null = null;

function replaceLocal(banks: SavedBank[], rosters: Roster[]) {
  useQuestionLibrary.setState({ banks });
  useRosterLibrary.setState({ rosters });
}

/** 這台原本的東西要不要加進帳號；不要的先收著，登出後放回來。byDefault 是題庫要不要共享，沒問就不帶 */
export function join(add: boolean, byDefault?: boolean) {
  if (!arrived) return;
  if (!add) {
    localStorage.setItem(GUEST, JSON.stringify({ banks: useQuestionLibrary.getState().banks, rosters: useRosterLibrary.getState().rosters, plays: useBankPlays.getState().counts }));
    replaceLocal([], []);
    resetPlays();
  }
  useSyncState.setState({ ...NOBODY, user: arrived });
  arrived = null;
  // 還沒送出去之前不能寫「已同步」
  useSync.setState({ asking: null, status: "syncing" });
  // 先存選擇再送題庫。沒存成的話伺服器當作還沒問過，不會公開，「我的教材」會再問一次
  void (byDefault === undefined ? Promise.resolve() : changeSharing({ byDefault }).catch(() => {})).then(sync);
}

/** 把這位老師的東西從這台清掉。記憶體裡還有一份，呼叫完要馬上重新載入 */
async function wipe(banks: SavedBank[], rosters: Roster[], plays: Record<string, number> = {}) {
  clearTimeout(timer);
  // 先忘掉帳號再換資料，換資料時才不會觸發同步
  useSyncState.setState(NOBODY);
  replaceLocal(banks, rosters);
  for (const key of Object.keys(localStorage)) if (!KEEP.has(key)) localStorage.removeItem(key);
  resetPlays(plays);
  sessionStorage.clear();
  // 打開過的分享連結也可能有名單
  if ("caches" in window) await caches.delete("apis").catch(() => false);
}

/** 登出：放回登入前的 */
async function leave() {
  const guest = JSON.parse(localStorage.getItem(GUEST) ?? "null") as { banks: SavedBank[]; rosters: Roster[]; plays?: Record<string, number> } | null;
  localStorage.removeItem(GUEST);
  await wipe(guest?.banks ?? [], guest?.rosters ?? [], guest?.plays);
  location.assign("/my/banks");
}

/** 登出前先把還沒存的送上去，再問一次 */
export async function askLeave(act: "out" | "delete") {
  if (act === "out") await sync();
  useSync.setState({ leaving: { act, left: unsynced() } });
}

export async function signOut() {
  const res = await fetch("/api/auth/sign-out", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  if (!res.ok) throw new Error(String(res.status));
  await leave();
}

export async function deleteAccount() {
  const res = await fetch("/api/library", { method: "DELETE" });
  if (!res.ok) throw new Error(String(res.status));
  await leave();
}
