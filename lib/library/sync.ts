import { storeLessons, useLessonLibrary, type Lesson } from "@/lib/lessons/library";
import { useQuestionLibrary, type SavedBank } from "@/lib/questions/library";
import { useRosterLibrary, type Roster } from "@/lib/rosters/library";
import { keyOf, LIMITS, MAX_ITEM_BYTES, type Change, type Kind, type SyncResponse } from "./items";
import { NOBODY, useSync, useSyncState } from "./state";

/** 一次送多少；伺服器一包收 2 MB */
const BATCH_BYTES = 500_000;
const DEBOUNCE = 3_000;
/** 沒有登入時的教材，登出後放回來 */
const GUEST = "library-guest";
/**
 * 換人用這台裝置時留下來的，其他全部清掉：工具設定裡到處都可能有學生的名字（名單、隊名、骰面、檢討題目）。
 * 列「留」不列「清」，以後新增的設定預設就會清掉。
 */
const KEEP = new Set([GUEST, "library-sync", "question-banks", "class-rosters", "my-lessons", "question-speech", "noise-meter", "practiceSound", "home-theme", "offline-assets-version", "buzz-uid"]);

const local = (): Change[] => [
  ...useQuestionLibrary.getState().banks.map((data) => ({ kind: "bank" as const, id: data.id, updatedAt: data.updatedAt, data })),
  ...useRosterLibrary.getState().rosters.map((data) => ({ kind: "roster" as const, id: data.id, updatedAt: data.updatedAt, data })),
  ...useLessonLibrary.getState().lessons.map((data) => ({ kind: "lesson" as const, id: data.id, updatedAt: data.updatedAt, data })),
];

/** 還沒告訴雲端的改動。這台放不下雲端的新版、留著舊版的不算 */
export function pending(items: Change[], known: Record<string, number>, removed: Record<string, number>, skipped: Record<string, number> = {}): Change[] {
  const alive = new Set(items.map(keyOf));
  return [
    ...items.filter((item) => known[keyOf(item)] !== item.updatedAt && !(skipped[keyOf(item)] > item.updatedAt)),
    ...Object.entries(removed)
      .filter(([key]) => !alive.has(key))
      .map(([key, updatedAt]) => ({ kind: kindOf(key), id: key.slice(key.indexOf(":") + 1), updatedAt, data: null })),
  ];
}

const kindOf = (key: string) => key.slice(0, key.indexOf(":")) as Kind;

/** 雲端收得下的才送：太大的、份數滿了的送幾次都一樣，每次重送會用完一天的量 */
export function sendable(changes: Change[], known: Record<string, number>): Change[] {
  const room = { ...LIMITS };
  for (const key of Object.keys(known)) room[kindOf(key)]--;
  for (const change of changes) if (!change.data && keyOf(change) in known) room[change.kind]++;
  return changes.filter((c) => !c.data || (JSON.stringify(c.data).length <= MAX_ITEM_BYTES && (keyOf(c) in known || room[c.kind]-- > 0)));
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
  receiveLessons(items.filter((c) => c.kind === "lesson"));
}

/** 課程可能有照片，這台不一定放得下：放不下的記著不拿，原本的不動 */
function receiveLessons(items: Change[]) {
  if (!items.length) return;
  const add = (changes: Change[]) => storeLessons(merge<Lesson>(useLessonLibrary.getState().lessons, "lesson", changes).sort((a, b) => b.updatedAt - a.updatedAt));
  const failed = new Set<string>();
  if (!add(items)) {
    // 先刪再加，新的先放
    add(items.filter((c) => !c.data));
    for (const change of items.filter((c) => c.data).sort((a, b) => b.updatedAt - a.updatedAt)) if (!add([change])) failed.add(keyOf(change));
  }
  useSyncState.setState((s) => {
    const skipped = { ...s.skipped };
    for (const change of items) {
      if (failed.has(keyOf(change))) skipped[keyOf(change)] = change.updatedAt;
      else delete skipped[keyOf(change)];
    }
    return { skipped };
  });
}

class SignedOut extends Error {}
class OtherAccount extends Error {}

async function call(userId: string | null, cursor: number, changes: Change[]): Promise<SyncResponse> {
  const res = await fetch("/api/library", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId, cursor, changes }) });
  if (res.status === 401) throw new SignedOut();
  if (res.status === 409) throw new OtherAccount();
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

async function round() {
  const { known, user } = useSyncState.getState();
  if (!user) return;
  for (const changes of batches(sendable(changed(), known))) {
    let sent = changes;
    for (;;) {
      const answer = await call(user.id, useSyncState.getState().cursor, sent);
      // 等回應的時候別的分頁登出或換了帳號：這份不是給現在這些資料的
      if (useSyncState.getState().user?.id !== user.id) return;
      apply(sent, answer);
      if (!answer.more) break;
      sent = [];
    }
  }
  const left = changed();
  useSync.setState({ over: left.length - sendable(left, useSyncState.getState().known).length });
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
      const { known, removed, skipped } = useSyncState.getState();
      const lost = Object.keys(known).filter((key) => !here.has(key) && !(key in removed) && !(key in skipped));
      // 剛刪掉課程、騰出空間了：放不下的也再拿一次
      const freed = Object.keys(skipped).length > 0 && Object.keys(removed).some((key) => key.startsWith("lesson:"));
      // 只忘掉不見的那幾份，其他的不用重送
      if (lost.length || freed) useSyncState.setState({ cursor: 0, known: Object.fromEntries(Object.entries(known).filter(([key]) => !lost.includes(key))) });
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

const changed = () => {
  const { known, removed, skipped } = useSyncState.getState();
  return pending(local(), known, removed, skipped);
};
export const unsynced = () => changed().length;

let timer: ReturnType<typeof setTimeout> | undefined;
let watching = false;
let last = 0;
/** 用到教材的頁面掛上來時叫：先同步一次，之後改完停 3 秒就存 */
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
  useLessonLibrary.subscribe(later);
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
    const { user } = await call(null, 0, []);
    const before = useSyncState.getState().user;
    if (before?.id === user.id) {
      useSync.setState({ status: "idle" });
      return void sync();
    }
    // 上一位老師沒登出就換人：先把他的東西清乾淨，重新載入再當成剛登入
    if (before) {
      await wipe(NOTHING);
      return location.replace(`${location.pathname}?signed-in=1`);
    }
    useSync.setState({ status: "idle" });
    const { lessons, banks, rosters } = localShelf();
    arrived = user;
    if (lessons.length || banks.length || rosters.length) useSync.setState({ asking: { lessons: lessons.length, banks: banks.length, rosters: rosters.length } });
    else join(true);
  } catch (error) {
    useSync.setState({ status: error instanceof SignedOut ? "expired" : "failed" });
  }
}
let arrived: SyncResponse["user"] | null = null;

interface Shelf {
  banks: SavedBank[];
  rosters: Roster[];
  lessons: Lesson[];
}
const NOTHING: Shelf = { banks: [], rosters: [], lessons: [] };
const localShelf = (): Shelf => ({ banks: useQuestionLibrary.getState().banks, rosters: useRosterLibrary.getState().rosters, lessons: useLessonLibrary.getState().lessons });

function replaceLocal({ banks, rosters, lessons }: Shelf) {
  useQuestionLibrary.setState({ banks });
  useRosterLibrary.setState({ rosters });
  useLessonLibrary.setState({ lessons });
}

/** 這台原本的東西要不要加進帳號；不要的先收著，登出後放回來 */
export function join(add: boolean) {
  if (!arrived) return;
  if (!add) {
    // 先清再收：兩份同時放著，有照片的課程會超過瀏覽器的空間
    const guest = localShelf();
    replaceLocal(NOTHING);
    try {
      localStorage.setItem(GUEST, JSON.stringify(guest));
    } catch (error) {
      replaceLocal(guest);
      throw error;
    }
  }
  useSyncState.setState({ ...NOBODY, user: arrived });
  arrived = null;
  useSync.setState({ asking: null });
  void sync();
}

/** 把這位老師的東西從這台清掉。記憶體裡還有一份，呼叫完要馬上重新載入 */
async function wipe(next: Shelf) {
  clearTimeout(timer);
  // 先忘掉帳號再換資料，換資料時才不會觸發同步
  useSyncState.setState(NOBODY);
  replaceLocal(NOTHING);
  for (const key of Object.keys(localStorage)) if (!KEEP.has(key)) localStorage.removeItem(key);
  replaceLocal(next);
  sessionStorage.clear();
  // 打開過的分享連結也可能有名單
  if ("caches" in window) await caches.delete("apis").catch(() => false);
}

/** 登出：放回登入前的 */
async function leave() {
  const guest = JSON.parse(localStorage.getItem(GUEST) ?? "null") as Partial<Shelf> | null;
  localStorage.removeItem(GUEST);
  await wipe({ ...NOTHING, ...guest });
  location.assign("/my/lessons");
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
