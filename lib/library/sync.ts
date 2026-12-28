import { useQuestionLibrary, type SavedBank } from "@/lib/questions/library";
import { useRosterLibrary, type Roster } from "@/lib/rosters/library";
import { keyOf, type Change, type Kind, type SyncResponse } from "./items";
import { NOBODY, useSync, useSyncState } from "./state";

/** 一次送多少；伺服器一包收 2 MB */
const BATCH_BYTES = 500_000;
const DEBOUNCE = 3_000;
/** 沒有登入時的題庫與名單，登出後放回來 */
const GUEST = "library-guest";
/** 登出時一起清掉的工具設定：老師填過學生或隊伍的名字 */
const WITH_NAMES = ["wheel-spinner", "gacha-machine", "ladder", "scoreboard", "monopoly-game", "territory-game", "morris-game", "cannon-game"];

const local = (): Change[] => [
  ...useQuestionLibrary.getState().banks.map((data) => ({ kind: "bank" as const, id: data.id, updatedAt: data.updatedAt, data })),
  ...useRosterLibrary.getState().rosters.map((data) => ({ kind: "roster" as const, id: data.id, updatedAt: data.updatedAt, data })),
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

function apply(sent: Change[], { items, cursor, rejected }: SyncResponse) {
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
    return { cursor, known, removed };
  });
  useQuestionLibrary.setState((s) => ({ banks: merge<SavedBank>(s.banks, "bank", items).sort((a, b) => b.updatedAt - a.updatedAt) }));
  useRosterLibrary.setState((s) => ({ rosters: merge<Roster>(s.rosters, "roster", items) }));
}

class SignedOut extends Error {}

async function call(cursor: number, changes: Change[]): Promise<SyncResponse> {
  const res = await fetch("/api/library", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cursor, changes }) });
  if (res.status === 401) throw new SignedOut();
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

async function round() {
  const { known, removed, user } = useSyncState.getState();
  let over = 0;
  for (const changes of batches(pending(local(), known, removed))) {
    let sent = changes;
    for (;;) {
      const answer = await call(useSyncState.getState().cursor, sent);
      // 別的分頁換了帳號：這份回應不是給現在這些資料的
      if (answer.user.id !== user?.id || useSyncState.getState().user?.id !== user.id) return;
      apply(sent, answer);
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
    const { user } = await call(0, []);
    const before = useSyncState.getState().user;
    if (before?.id === user.id) {
      useSync.setState({ status: "idle" });
      return void sync();
    }
    // 上一位老師沒登出就換人：他的東西不能進到這個帳號
    if (before) replaceLocal([], []);
    useSync.setState({ status: "idle" });
    const banks = useQuestionLibrary.getState().banks.length;
    const rosters = useRosterLibrary.getState().rosters.length;
    arrived = user;
    if (banks || rosters) useSync.setState({ asking: { banks, rosters } });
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

/** 這台原本的東西要不要加進帳號；不要的先收著，登出後放回來 */
export function join(add: boolean) {
  if (!arrived) return;
  if (!add) {
    localStorage.setItem(GUEST, JSON.stringify({ banks: useQuestionLibrary.getState().banks, rosters: useRosterLibrary.getState().rosters }));
    replaceLocal([], []);
  }
  useSyncState.setState({ ...NOBODY, user: arrived });
  arrived = null;
  useSync.setState({ asking: null });
  void sync();
}

/** 把這位老師的東西從這台清掉，放回登入前的，重新載入 */
async function leave() {
  const guest = JSON.parse(localStorage.getItem(GUEST) ?? "null") as { banks: SavedBank[]; rosters: Roster[] } | null;
  clearTimeout(timer);
  useSyncState.setState(NOBODY);
  replaceLocal(guest?.banks ?? [], guest?.rosters ?? []);
  localStorage.removeItem(GUEST);
  for (const name of WITH_NAMES) localStorage.removeItem(name);
  sessionStorage.clear();
  // 打開過的分享連結也可能有名單
  if ("caches" in window) await caches.delete("apis").catch(() => false);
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
