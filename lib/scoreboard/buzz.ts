import { create } from "zustand";
import * as Sentry from "@sentry/nextjs";
import {
  RELAYS, addPlayer, hushCloseNoise, isConnectedToHost, loadSignaling, makeCode, myUid, quiet, synchronizeNewPeer, watchRelays,
  type JoinPayload, type Member, type RelayStatus,
} from "@/lib/live-room";
import { useScoreboardStore } from "./store";

export {
  MAX_PLAYERS, RELAY_TIMEOUT_MS, STATE_RETRY_MS, addPlayer, claimDevice, isConnectedToHost, relayStatus, synchronizeNewPeer, warmSignaling,
  type JoinPayload, type RelayStatus,
} from "@/lib/live-room";
export type Buzzer = Member;

/**
 * 連線搶答：老師的計分板當主機，學生用手機掃 QR 進來按鈴。
 *
 * 沒有自己的伺服器，所以走 trystero 的 WebRTC 房間 —— 配對訊息借用公開的
 * nostr relay，真正的搶答封包是裝置對裝置直連。同一間教室的 wifi 底下，
 * 延遲就是區網延遲；配對那一下仍需要對外網路。
 */

export interface BuzzStore {
  /** 四碼房間代號；null = 沒開房 */
  code: string | null;
  /** 老師目前有沒有啟用連線模式；關掉時保留資料通道，之後可用原房號恢復 */
  enabled: boolean;
  /** 開放搶答中；老師按「開始搶答」才放行，避免上一題的手殘按到下一題 */
  open: boolean;
  players: Buzzer[];
  /** 學生端：現在有沒有連到老師。斷線時手機上要看得出來 */
  connected: boolean;
  /**
   * 配對伺服器的狀態。trystero 的 joinRoom() 不等 relay 連上就回傳，所以「開好房」
   * 不代表房間真的存在 —— relay 全被擋掉時，老師這邊房號和 QR 一樣照常顯示，
   * 學生卻永遠進不來。要真的去問 socket 才知道。
   */
  relay: RelayStatus;
  /** 按鈴順序，先到先排 */
  order: Buzzer[];
  /** 老師端：還沒開放搶答時按了鈴的人（uid），名單上亮一下舉手 */
  raised: string[];
}

export const useBuzzStore = create<BuzzStore>(() => ({
  code: null,
  enabled: false,
  open: false,
  players: [],
  order: [],
  raised: [],
  connected: false,
  relay: "connecting",
}));

const set = useBuzzStore.setState;
const get = useBuzzStore.getState;

/**
 * 房號記在 localStorage：老師不小心重整、或投影到一半換頁回來，
 * 黑板上寫的房號還是那一個，全班不用重掃。要換人上課再按「重新建立房間」。
 */
const CODE_KEY = "scoreboard-buzz-code";
const savedCode = () => {
  const c = localStorage.getItem(CODE_KEY);
  return c && /^[A-Z2-9]{4}$/.test(c) ? c : null;
};
const rememberCode = (code: string) => localStorage.setItem(CODE_KEY, code);

const APP_ID = "teachbox100-scoreboard";

const roomId = (code: string) => `${APP_ID}-${code}`;

/** 房間 + 三個 action 的 sender，主機與學生共用同一份形狀 */
type Room = {
  leave: () => void;
  sendJoin: (name: string) => void;
  sendBuzz: () => void;
};

let stopRelays: (() => void) | null = null;
let room: Room | null = null;
let unbroadcast: (() => void) | null = null;
/** 學生端自己填的名字；連上老師的那一刻要拿它報到 */
let myName = "";
/** 自己的 peer id；學生端拿來算「我是第幾個按的」 */
let mySelfId = "";
export const getSelfId = () => mySelfId;

// trystero 只在瀏覽器跑得動（WebRTC），動態載入避免進到 SSR 與首屏 bundle
async function connect(code: string, host: boolean) {
  hushCloseNoise();
  let phase: "load-signaling" | "join-room" = "load-signaling";
  let r: ReturnType<Awaited<ReturnType<typeof loadSignaling>>["joinRoom"]>;
  try {
    const signaling = await loadSignaling();
    set({ relay: "connecting" });
    stopRelays?.();
    stopRelays = watchRelays(signaling, { feature: "scoreboard-buzz", unit: "Scoreboard" }, (relay) => set({ relay }));
    phase = "join-room";
    r = signaling.joinRoom(
      { appId: APP_ID, relayConfig: { urls: RELAYS, redundancy: RELAYS.length } },
      roomId(code),
    );
    quiet(r.getSelf().then((self) => (mySelfId = self.peerId)));
  } catch (error) {
    Sentry.withScope((scope) => {
      scope.setTag("feature", "scoreboard-buzz");
      scope.setTag("phase", phase);
      scope.setTag("role", host ? "host" : "player");
      Sentry.captureException(error);
    });
    throw error;
  }

  // 學生端認定的老師：第一個推狀態來的 peer。其他同房的人推的一律不理，
  // 免得同學自己送假的「開放搶答／名次」給全班；老師斷線才重新認。
  let hostPeer: string | null = null;
  const state = r.makeAction<{ open: boolean; order: Buzzer[] }>("state");
  if (!host)
    state.onMessage((s, { peerId }) => {
      hostPeer ??= peerId;
      if (peerId !== hostPeer) return;
      set({
        connected: isConnectedToHost(hostPeer, r.getPeers()),
        open: s.open,
        order: s.order,
      });
      // 暫停期間才打開舊 QR 的學生尚未被老師收進名單；恢復廣播時補報到。
      if (myName) quiet(join.send({ uid: myUid(), name: myName }));
    });

  // 被擋下的報到（格子主人的舊連線還沒斷）先記著，舊連線一離開就補收。
  // 手機息屏重連時，新連線常常比舊連線的斷線通知先到。
  const pending = new Map<string, { peerId: string; payload: JoinPayload }>();
  const admit = (peerId: string, payload: JoinPayload) => {
    if (!get().enabled) return;
    const before = get().players;
    const after = addPlayer(before, peerId, payload, new Set(Object.keys(r.getPeers())));
    if (after === before) {
      const owner = before.find((p) => p.uid === String(payload.uid));
      if (owner && owner.id !== peerId)
        pending.set(String(payload.uid), { peerId, payload });
      return;
    }
    pending.delete(String(payload.uid));
    set({ players: after, order: rebindOrder(get().order, after) });
  };

  const join = r.makeAction<JoinPayload>("join");
  if (host) join.onMessage((payload, { peerId }) => admit(peerId, payload));

  const buzz = r.makeAction<null>("buzz");
  if (host)
    buzz.onMessage((_, { peerId }) => {
      const hand = handRaiser(get(), peerId);
      if (hand) return raiseHand(hand);
      const next = nextOrder(get(), peerId);
      if (!next) return;
      set({ order: next });
      onBuzzHandlers.forEach((fn) => fn(next.length));
    });

  if (host) {
    const broadcast = () => {
      const { open, order } = get();
      // uid 是學生認回格子的憑據，不能廣播出去給全班拿去冒用
      quiet(state.send({ open, order: order.map((b) => ({ ...b, uid: "" })) }));
    };
    // state 變動就同步給全班；新 peer 先立刻拿當前狀態，再短暫補送一次。
    // 舉手只亮在老師的名單上，不必推給全班
    unbroadcast = useBuzzStore.subscribe((s, prev) => {
      if (s.raised === prev.raised) broadcast();
    });
    r.onPeerJoin(() => synchronizeNewPeer(broadcast));
    r.onPeerLeave(() =>
      pending.forEach(({ peerId, payload }) => admit(peerId, payload)),
    );
    // 刻意不處理 onPeerLeave：手機息屏、切 App 都會斷線，格子不能因此消失。
    // 學生重連時用名字認回同一格（見 addPlayer），分數才留得住。
  } else {
    // 剛 joinRoom 的當下還沒有任何 peer，這時候送出去的報到是丟進虛空。
    // 等老師那端真的連上再送一次（斷線重連也走這條）。
    // 斷線（息屏、切 App、換網路）之後 trystero 會自己重新配對，
    // 這裡只負責在重新連上時補送一次報到，並把狀態反映到畫面上。
    const sync = () =>
      set({ connected: isConnectedToHost(hostPeer, r.getPeers()) });
    r.onPeerJoin(() => {
      sync();
      if (myName) quiet(join.send({ uid: myUid(), name: myName }));
    });
    r.onPeerLeave(({ peerId }) => {
      if (peerId === hostPeer) hostPeer = null;
      sync();
      if (!hostPeer) set({ open: false });
    });
  }

  room = {
    leave: () => void r.leave(),
    sendJoin: (name) => {
      myName = name;
      // 老師若已經在線就立刻到，還沒連上就等 onPeerJoin 補送
      if (Object.keys(r.getPeers()).length)
        quiet(join.send({ uid: myUid(), name }));
    },
    sendBuzz: () => quiet(buzz.send(null)),
  };
  return room;
}

/** 學生重連換了 peer id，已按到的名次也要跟著認回同一台裝置。 */
export function rebindOrder(order: Buzzer[], players: Buzzer[]): Buzzer[] {
  return order.map((entry) => players.find((player) => player.uid === entry.uid) ?? entry);
}

/**
 * 收到按鈴時算出新的順序；不該計入就回 null。
 * 沒開放搶答、沒報到過、同一個人按第二次，這三種都不計。
 */
export function nextOrder(
  { open, order, players }: Pick<BuzzStore, "open" | "order" | "players">,
  peerId: string,
): Buzzer[] | null {
  const who = players.find((p) => p.id === peerId);
  if (!open || !who || order.some((b) => b.id === peerId)) return null;
  return [...order, who];
}

/**
 * 還沒開放搶答時按鈴＝舉手：不計名次，只讓老師在名單上看到「這支手機連得到」。
 * 回傳舉手的人的 uid；開放中或沒報到過就回 null。
 */
export function handRaiser(
  { open, players }: Pick<BuzzStore, "open" | "players">,
  peerId: string,
): string | null {
  if (open) return null;
  return players.find((p) => p.id === peerId)?.uid ?? null;
}

export const RAISE_MS = 1000;
const raiseTimers = new Map<string, ReturnType<typeof setTimeout>>();
/** 連按會重新計時，放下手的時間永遠是最後一下之後 1 秒 */
function raiseHand(uid: string) {
  clearTimeout(raiseTimers.get(uid));
  if (!get().raised.includes(uid)) set({ raised: [...get().raised, uid] });
  raiseTimers.set(
    uid,
    setTimeout(() => {
      raiseTimers.delete(uid);
      set({ raised: get().raised.filter((u) => u !== uid) });
    }, RAISE_MS),
  );
}

/** 主機端每次有人按鈴時的回呼（拿來播音效），回傳值是這是第幾個按的 */
const onBuzzHandlers = new Set<(rank: number) => void>();
export const onBuzz = (fn: (rank: number) => void) => {
  onBuzzHandlers.add(fn);
  return () => {
    onBuzzHandlers.delete(fn);
  };
};

/**
 * 連線模式下，計分板的格子直接等於連進來的人：加入就多一格，名字就是格名。
 * setNames 是照順位對齊的，順位不動分數就不會跑掉。
 */
let unsync: (() => void) | null = null;
const syncTeams = () =>
  useBuzzStore.subscribe((s, prev) => {
    if (s.players === prev.players || s.players.length === 0) return;
    useScoreboardStore.getState().setNames(s.players.map((p) => p.name));
  });

/** 老師端：開房。回傳四碼代號 */
export async function openRoom() {
  // 關閉開關只是暫停：資料通道與名單仍在，重新打開便能沿用原房號立即恢復。
  if (room && get().code) {
    const code = get().code!;
    set({ enabled: true, open: false, order: [] });
    const players = get().players;
    if (players.length)
      useScoreboardStore.getState().setNames(players.map((p) => p.name));
    return code;
  }
  const code = savedCode() ?? makeCode();
  rememberCode(code);
  // QR 出現前老師端已經加入 signaling room；學生掃得很快也不會先連到空房。
  await connect(code, true);
  // connected 是學生端在用的（有沒有連到老師）；老師端看的是 relay 狀態
  set({ code, enabled: true, open: false, players: [], order: [] });
  // 開房就清空格子：接下來幾組由誰連進來決定
  useScoreboardStore.setState({ teams: [] });
  unsync = syncTeams();
  return code;
}

/** 換一個房號：舊房號作廢，還連著的學生要重掃。用在換班上課 */
export async function renewCode() {
  const wasOpen = get().enabled;
  destroyRoom();
  rememberCode(makeCode());
  if (wasOpen) await openRoom();
}

/** 老師關掉開關時只暫停，讓原本的手機之後能用同一房號繼續。 */
export function closeRoom() {
  set({ enabled: false, open: false, order: [] });
}

/** 換房號才真的拆掉 WebRTC 房間。 */
function destroyRoom() {
  unsync?.();
  unbroadcast?.();
  unsync = unbroadcast = null;
  room?.leave();
  room = null;
  stopRelays?.();
  stopRelays = null;
  set({
    code: null,
    enabled: false,
    open: false,
    players: [],
    order: [],
    raised: [],
    connected: false,
    relay: "connecting",
  });
}

/** 開放／關閉搶答。開放時順便清掉上一題的順序 */
export const setOpen = (open: boolean) =>
  set(open ? { open, order: [] } : { open });

export const clearOrder = () => set({ order: [] });

/** 學生端：加入房間並報到 */
export async function joinAsPlayer(code: string, name: string) {
  const r = room ?? (await connect(code, false));
  set({ code, enabled: true });
  r.sendJoin(name);
}

export const sendBuzz = () => room?.sendBuzz();

/** 學生端用：我按到第幾個？沒按是 0 */
export const myRank = (order: Buzzer[]) =>
  order.findIndex((b) => b.id === mySelfId) + 1;
