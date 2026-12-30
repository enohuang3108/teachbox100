import { onThemeChange, setTheme } from "@/components/home/theme";
import { chosenTheme, type ThemeKey } from "@/components/home/theme-key";
import { chosenAssist, onAssistChange, setAssist } from "@/lib/assist-defaults";
import { storeLessons, useLessonLibrary, type Lesson } from "@/lib/lessons/library";
import { useQuestionLibrary, type SavedBank } from "@/lib/questions/library";
import { useRosterLibrary, type Roster } from "@/lib/rosters/library";
import { toast } from "sonner";
import { takeDown } from "./follow";
import { sameAssist, type Assist } from "./assist";
import { bytesOf, keyOf, LIMITS, MAX_ITEM_BYTES, type Change, type DevicePlays, type Kind, type SyncRequest, type SyncResponse } from "./items";
import { landed, resetPlays, takePlays, useBankPlays } from "./my-plays";
import { forgetKept } from "./public-client";
import { ARRIVING, arriving, type SyncState, NOBODY, useSync, useSyncState } from "./state";

/** 一次送多少；伺服器一包收 2 MB */
const BATCH_BYTES = 500_000;
const DEBOUNCE = 3_000;
/** 沒有登入時的教材，登出後放回來 */
const GUEST = "library-guest";
/**
 * 換人用這台裝置時留下來的，其他全部清掉：工具設定裡到處都可能有學生的名字（名單、隊名、骰面、檢討題目）。
 * 列「留」不列「清」，以後新增的設定預設就會清掉。
 */
const KEEP = new Set([GUEST, "library-sync", "question-banks", "class-rosters", "my-lessons", "question-speech", "noise-meter", "practiceSound", "home-theme", "teachbox-zhuyin", "offline-assets-version", "buzz-uid", "renamed-notice"]);

export const local = (): Change[] => [
  ...useRosterLibrary.getState().rosters.map((data) => ({ kind: "roster" as const, id: data.id, updatedAt: data.updatedAt, data })),
  ...useQuestionLibrary.getState().banks.map((data) => ({ kind: "bank" as const, id: data.id, updatedAt: data.updatedAt, data })),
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
  return changes.filter((c) => !c.data || (bytesOf(c.data) <= MAX_ITEM_BYTES && (keyOf(c) in known || room[c.kind]-- > 0)));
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

/** 這台沒有動過的那幾份：雲端已經有這一版 */
export const settledKeys = (items: Change[], known: Record<string, number>) => new Set(items.filter((item) => known[keyOf(item)] === item.updatedAt).map(keyOf));

/**
 * 雲端送來的併進這台：等回應的時候又改過的，留這台比較新的。
 * clean 是這台沒動過的，一律收雲端的：這台的時鐘快的話，沒改過的舊版看起來也比較新
 */
export function merge<T extends { id: string; updatedAt: number }>(mine: T[], kind: Kind, incoming: Change[], clean: ReadonlySet<string> = new Set()): T[] {
  const news = new Map(incoming.filter((c) => c.kind === kind).map((c) => [c.id, c]));
  if (!news.size) return mine;
  const kept = mine.flatMap((item) => {
    const change = news.get(item.id);
    if (!change || (item.updatedAt > change.updatedAt && !clean.has(keyOf(change)))) return [item];
    return change.data ? [change.data as unknown as T] : [];
  });
  const ids = new Set(mine.map((item) => item.id));
  return [...kept, ...[...news.values()].filter((c) => c.data && !ids.has(c.id)).map((c) => c.data as unknown as T)];
}

function apply(sent: Change[], then: Pick<SyncState, "links" | "sharing">, { items, cursor, rejected, sharing, links, takenDown }: SyncResponse) {
  // 先拿掉再併：併進來的刪除紀錄沒有原因，老師只會看到它不見了
  if (takenDown?.length) takeDown(takenDown);
  if (sent.some((c) => c.kind === "bank")) forgetKept();
  const clean = settledKeys(local(), useSyncState.getState().known);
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
    return {
      cursor, known, removed,
      // 等回應的時候改了給誰用：這份是之前的，不能蓋回去
      sharing: s.sharing === then.sharing ? (sharing ?? s.sharing) : s.sharing,
      links: s.links === then.links ? (links ?? s.links) : s.links,
    };
  });
  useQuestionLibrary.setState((s) => ({ banks: merge<SavedBank>(s.banks, "bank", items, clean).sort((a, b) => b.updatedAt - a.updatedAt) }));
  useRosterLibrary.setState((s) => ({ rosters: merge<Roster>(s.rosters, "roster", items, clean) }));
  receiveLessons(items.filter((c) => c.kind === "lesson"), clean);
}

/** 課程可能有照片，這台不一定放得下：放不下的記著不拿，原本的不動 */
function receiveLessons(items: Change[], clean: ReadonlySet<string>) {
  if (!items.length) return;
  const add = (changes: Change[]) => storeLessons(merge<Lesson>(useLessonLibrary.getState().lessons, "lesson", changes, clean).sort((a, b) => b.updatedAt - a.updatedAt));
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

async function call(userId: string | null, cursor: number, changes: Change[], plays?: DevicePlays, prefs?: Prefs): Promise<SyncResponse> {
  const res = await fetch("/api/library", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId, cursor, changes, plays, ...prefs }) });
  if (res.status === 401) throw new SignedOut();
  if (res.status === 409) throw new OtherAccount();
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

/** 跟著帳號的個人設定 */
type Prefs = Pick<SyncRequest, "theme" | "assist">;
/** 老師在這台換過、還沒告訴雲端的 */
const newPrefs = (): Prefs => {
  const known = useSyncState.getState();
  const [theme, assist] = [chosenTheme(), chosenAssist()];
  return { ...(theme && theme !== known.theme && { theme }), ...(assist && !sameAssist(assist, known.assist) && { assist }) };
};
const hasNewPrefs = () => Object.keys(newPrefs()).length > 0;
/** 等回應的時候又換了一次就留著，下一趟再送。伺服器沒回（舊版）當作收下了 */
function applyPrefs(sent: Prefs, { theme = sent.theme ?? null, assist = sent.assist ?? null }: Pick<SyncResponse, "theme" | "assist">) {
  const now = newPrefs();
  useSyncState.setState({ theme, assist });
  if (theme && now.theme === sent.theme && theme !== chosenTheme()) setTheme(theme);
  if (assist && sameAssist(now.assist, sent.assist) && !sameAssist(assist, chosenAssist())) setAssist(assist);
}

async function round() {
  const { known, user } = useSyncState.getState();
  if (!user) return;
  // 跟著第一包走，不為了次數多送一次；題庫也不會因為玩了一局就重存
  let plays = takePlays(useQuestionLibrary.getState().banks.map((b) => b.id));
  let prefs = newPrefs();
  for (const changes of batches(sendable(changed(), known))) {
    let sent = changes;
    for (;;) {
      const then = useSyncState.getState();
      const answer = await call(user.id, useSyncState.getState().cursor, sent, plays, prefs);
      // 等回應的時候別的分頁登出或換了帳號：這份不是給現在這些資料的
      if (useSyncState.getState().user?.id !== user.id) return;
      apply(sent, then, answer);
      applyPrefs(prefs, answer);
      prefs = newPrefs();
      landed(plays, answer.sharing?.mine);
      plays = undefined;
      if (!answer.more) break;
      sent = [];
    }
  }
  noteOver();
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
      sessionStorage.removeItem(OFFLINE_OK);
      localStorage.setItem(SYNCED, String(Date.now()));
      useSync.setState({ status: "idle", expired: null });
    } catch (error) {
      localStorage.removeItem(SYNCED); // 下一頁再試，才看得到登入過期
      if (error instanceof OtherAccount) return void arrive();
      if (error instanceof SignedOut) expire();
      else useSync.setState({ status: "failed" });
    } finally {
      running = null;
      // 送的時候又改了：再排一次。超過份數上限的一直都在，不算
      if (useSync.getState().status === "idle" && (unsynced() > useSync.getState().over.length || hasNewPrefs())) timer = setTimeout(syncIfChanged, DEBOUNCE);
    }
  })());
}

/** 這一份題庫或課程現在的內容確定存進帳號了才回 true。同步正在跑時改的要等下一趟 */
export async function stored(id: string, kind: "bank" | "lesson" = "bank") {
  for (let tries = 0; tries < 3; tries++) {
    await sync();
    const item = (kind === "bank" ? useQuestionLibrary.getState().banks : useLessonLibrary.getState().lessons).find((it) => it.id === id);
    if (item && useSyncState.getState().known[`${kind}:${id}`] === item.updatedAt) return true;
  }
  return false;
}

const changed = () => {
  const { known, removed, skipped } = useSyncState.getState();
  return pending(local(), known, removed, skipped);
};
export const unsynced = () => changed().length;
/** 記下帳號放不下、只留在這台的是哪幾份 */
function noteOver() {
  const left = changed();
  const fits = new Set(sendable(left, useSyncState.getState().known).map(keyOf));
  useSync.setState({ over: left.map(keyOf).filter((key) => !fits.has(key)) });
}
/** 有東西要送。超過份數上限、只留在這台的不算 */
const hasNews = () => sendable(changed(), useSyncState.getState().known).length > 0 || hasNewPrefs();

let timer: ReturnType<typeof setTimeout> | undefined;
let watching = false;
/** 上次跟雲端對過的時間。記在瀏覽器：每開一頁都問一次的話，免費的資料庫沒辦法休息 */
const SYNCED = "library-synced-at";
/** 沒有改動時隔多久再問。教材頁要看得到別台剛改的，其他頁不急 */
const quiet = () => Date.now() - Number(localStorage.getItem(SYNCED) ?? 0) < (location.pathname.startsWith("/my") ? 60_000 : 5 * 60_000);
/** 等的時候可能已經被別的動作一起送走了 */
const syncIfChanged = () => void (hasNews() && sync());
/** 用到教材的頁面掛上來時叫：先同步一次，之後改完停 3 秒就存 */
export function watch() {
  if (location.search.includes("signed-in")) {
    // 先記著再拿掉網址上的：處理到一半換頁，下一頁接著做
    sessionStorage.setItem(ARRIVING, "1");
    history.replaceState(null, "", location.pathname + location.hash);
    void arrive();
  } else if (arriving()) {
    // 已經在問要不要加入教材了，就等老師回答
    if (!arrived) void arrive(true);
  } else if (!quiet() || hasNews()) {
    void sync();
  } else if (useSyncState.getState().user) noteOver();
  if (watching) return;
  watching = true;
  const later = () => {
    if (!useSyncState.getState().user || !hasNews()) return;
    clearTimeout(timer);
    timer = setTimeout(syncIfChanged, DEBOUNCE);
  };
  useQuestionLibrary.subscribe(later);
  useRosterLibrary.subscribe(later);
  useLessonLibrary.subscribe(later);
  onThemeChange(later);
  onAssistChange(later);
  window.addEventListener("online", later);
  // 改完馬上關掉分頁：來得及就送，來不及下次打開會補
  document.addEventListener("visibilitychange", () => document.hidden && hasNews() && void sync());
}

/** 去 Google 登入，回到現在這一頁 */
export async function signIn() {
  const back = `${location.pathname}?signed-in=1`;
  const res = await fetch("/api/auth/sign-in/social", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider: "google", callbackURL: back, errorCallbackURL: location.pathname }) });
  const { url } = (await res.json()) as { url?: string };
  if (!res.ok || !url) throw new Error("sign-in unavailable");
  sessionStorage.setItem(ARRIVING, "1");
  location.assign(url);
}

const OFFLINE_OK = "sync-paused";
/** 登入過期：請老師重新登入，或先不同步繼續用。選過繼續用的，這次開著分頁就不再問，看頭像上那一圈 */
function expire() {
  useSync.setState({ status: "expired", ...(!sessionStorage.getItem(OFFLINE_OK) && { expired: { left: unsynced() } }) });
}
export function keepOffline() {
  sessionStorage.setItem(OFFLINE_OK, "1");
  useSync.setState({ expired: null });
}

/** 換成另一個帳號：把上一位的從這台清掉，重新載入再當成剛登入 */
export async function switchAccount() {
  await wipe(NOTHING);
  location.replace(`${location.pathname}?signed-in=1`);
}

let reaching: Promise<void> | null = null;
/** 同時只跑一個：頭像、分享、教材頁都可能來叫 */
const arrive = (resumed = false) => (reaching ??= reach(resumed).finally(() => (reaching = null)));

/** 剛從 Google 回來。user 還沒寫進去之前，這台的東西一筆都不會送出去。resumed 是換頁後接著做的 */
async function reach(resumed: boolean) {
  useSync.setState({ status: "syncing" });
  try {
    const { user, theme = null, assist = null } = await call(null, 0, []);
    const before = useSyncState.getState().user;
    // 這台本來就有帳號的，之後由平常的同步發現換了人
    if (before) sessionStorage.removeItem(ARRIVING);
    if (before?.id === user.id) {
      useSync.setState({ status: "idle" });
      return void sync();
    }
    // 上一位老師沒登出就換人。他還有沒同步的改動（例如登入過期後繼續改）就先問，清掉就沒了
    if (before) {
      const left = unsynced();
      if (!left) return void (await switchAccount());
      return useSync.setState({ status: "expired", switching: { from: before.email, to: user.email, left } });
    }
    useSync.setState({ status: "idle" });
    const { lessons, banks, rosters } = localShelf();
    arrived = { user, theme, assist };
    if (lessons.length || banks.length || rosters.length) useSync.setState({ asking: { lessons: lessons.length, banks: banks.length, rosters: rosters.length } });
    else join(true);
  } catch (error) {
    if (!(error instanceof SignedOut)) return useSync.setState({ status: "failed" });
    sessionStorage.removeItem(ARRIVING);
    // 去了 Google 又取消：本來就沒登入，不是過期
    if (resumed && !useSyncState.getState().user) useSync.setState({ status: "idle" });
    else expire();
  }
}
let arrived: { user: SyncResponse["user"]; theme: ThemeKey | null; assist: Assist | null } | null = null;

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
  // 另一個分頁已經答過了：這台現在是帳號的教材，不能再當成訪客的收起來
  if (useSyncState.getState().user) {
    arrived = null;
    sessionStorage.removeItem(ARRIVING);
    useSync.setState({ asking: null });
    return void sync();
  }
  if (!add) {
    // 先清再收：兩份同時放著，有照片的課程會超過瀏覽器的空間
    const guest = localShelf();
    replaceLocal(NOTHING);
    try {
      localStorage.setItem(GUEST, JSON.stringify({ ...guest, plays: useBankPlays.getState().counts }));
    } catch (error) {
      replaceLocal(guest);
      throw error;
    }
    resetPlays();
  }
  const { user, theme, assist } = arrived;
  useSync.setState({ declined: !add });
  useSyncState.setState({ ...NOBODY, user, theme, assist });
  // 剛登入以帳號記得的為準；帳號沒選過才用這台的
  if (theme) setTheme(theme);
  if (assist) setAssist(assist);
  arrived = null;
  sessionStorage.removeItem(ARRIVING);
  // 還沒送出去之前不能寫「已同步」
  useSync.setState({ asking: null, status: "syncing" });
  void sync();
}

/** 把這位老師的東西從這台清掉。記憶體裡還有一份，呼叫完要馬上重新載入 */
async function wipe(next: Shelf, plays: Record<string, number> = {}) {
  clearTimeout(timer);
  // 先忘掉帳號再換資料，換資料時才不會觸發同步
  useSyncState.setState(NOBODY);
  replaceLocal(NOTHING);
  for (const key of Object.keys(localStorage)) if (!KEEP.has(key)) localStorage.removeItem(key);
  replaceLocal(next);
  resetPlays(plays);
  sessionStorage.clear();
  // 打開過的分享連結也可能有名單
  if ("caches" in window) await caches.delete("apis").catch(() => false);
}

/** 登出：放回登入前的 */
async function leave() {
  const guest = JSON.parse(localStorage.getItem(GUEST) ?? "null") as (Partial<Shelf> & { plays?: Record<string, number> }) | null;
  localStorage.removeItem(GUEST);
  const { plays, ...shelf } = guest ?? {};
  await wipe({ ...NOTHING, ...shelf }, plays);
  location.assign("/my/lessons");
}

/** 登出前先把還沒存的送上去，再問一次 */
export async function askLeave(act: "out" | "delete") {
  if (act === "out") await sync();
  useSync.setState({ leaving: { act, left: unsynced(), user: useSyncState.getState().user } });
}

export async function signOut() {
  const res = await fetch("/api/auth/sign-out", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  if (!res.ok) throw new Error(String(res.status));
  await leave();
}

/** userId 是確認視窗上寫的那一位；伺服器發現登入的是別人就不刪 */
export async function deleteAccount(userId: string) {
  const res = await fetch("/api/library", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId }) });
  if (res.status === 409) {
    toast.error("這個瀏覽器已經換成別的帳號，沒有刪除");
    return void sync();
  }
  if (!res.ok) throw new Error(String(res.status));
  await leave();
}
