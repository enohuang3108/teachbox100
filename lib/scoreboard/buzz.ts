import { create } from "zustand";
import * as Sentry from "@sentry/nextjs";
import { useScoreboardStore } from "./store";

/**
 * 連線搶答：老師的計分板當主機，學生用手機掃 QR 進來按鈴。
 *
 * 沒有自己的伺服器，所以走 trystero 的 WebRTC 房間 —— 配對訊息借用公開的
 * nostr relay，真正的搶答封包是裝置對裝置直連。同一間教室的 wifi 底下，
 * 延遲就是區網延遲；配對那一下仍需要對外網路。
 */

export interface Buzzer {
  /** trystero 的 peer id，只在這一次連線有效 */
  id: string;
  /** 學生裝置上固定不變的 id；重連要靠它認回同一格 */
  uid: string;
  name: string;
  // trystero 的 payload 必須是純 JSON，多這行才過得了它的型別
  [k: string]: string;
}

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

/** connecting = 還在連；up = 至少一台通了；down = 全連不上 */
export type RelayStatus = "connecting" | "up" | "down";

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

// 去掉容易看錯的 0/O/1/I，老師要口述代號時才不會念錯
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const makeCode = () =>
  Array.from(
    { length: 4 },
    () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)],
  ).join("");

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

/**
 * 學生的身分 id。名字不能當身分：教室裡兩個小明、或兩個都沒填名字
 * （都變「同學」），用名字認人會把前一個人擠掉，他按鈴老師就看不到。
 *
 * 一台裝置一份（localStorage）：關掉分頁再重掃還是認回同一格，分數留得住。
 * 同一台裝置開兩個分頁的情形由 claimDevice() 擋掉，不會兩個分頁共用這個 id。
 */
const UID_KEY = "buzz-uid";
const myUid = () => {
  let uid = localStorage.getItem(UID_KEY);
  if (!uid) localStorage.setItem(UID_KEY, (uid = crypto.randomUUID()));
  return uid;
};

/**
 * 一台裝置只能有一個分頁在搶答：兩個分頁共用同一個身分 id，同時連著會互相
 * 擠掉 peer id，被擠掉的那個按鈴老師端不會顯示。
 *
 * 用 Web Locks 擋：拿到鎖的分頁一直握著不放，分頁關掉或瀏覽器當掉時由瀏覽器
 * 自動釋放，不需要心跳，也不會留下解不開的狀態。拿不到就是別的分頁已經進去了。
 */
export function claimDevice(): Promise<boolean> {
  if (!navigator.locks) return Promise.resolve(true);
  return new Promise<boolean>((resolve) => {
    navigator.locks
      .request("buzz-device", { ifAvailable: true }, (lock) => {
        resolve(!!lock);
        // 拿到就握到分頁關掉為止；沒拿到就直接放掉，讓 request 收工
        return lock ? new Promise<never>(() => {}) : undefined;
      })
      // 鎖不到（權限、非安全來源）就不擋：寧可多一格，也別讓學生進不來
      .catch(() => resolve(true));
  });
}

const APP_ID = "teachbox100-scoreboard";

/**
 * 配對用的 nostr relay。trystero 內建 24 台，實測有 10 台已經死掉或改成要驗證，
 * 而它預設只隨機挑 5 台，抽到地雷就卡在配對。這裡改成指定實測活著的幾台並全部用上，
 * 任何一台通得了就配對得成。
 *
 * relay 只轉加密過的連線名片，搶答封包是裝置直連，不經過它們。
 *
 * 挑的時候要測「寫得進去」而不是「連得上」：有些 relay 連線與查詢都正常，
 * 送 event 才回 restricted（要付費）或 blocked（不收短暫訊息），
 * 而配對正是在送 event。scripts/probe-relays.mjs 測的就是寫入。
 * 這些都是別人的公開伺服器，會陸續死掉，連不上時回去跑那支換一批。
 */
const RELAYS = [
  "wss://nostr-01.yakihonne.com",
  "wss://bucket.coracle.social",
  "wss://purplerelay.com",
  "wss://nos.lol",
  "wss://relay.snort.social",
  "wss://relay.primal.net",
];
const roomId = (code: string) => `${APP_ID}-${code}`;

/** 房間 + 三個 action 的 sender，主機與學生共用同一份形狀 */
type Room = {
  leave: () => void;
  sendJoin: (name: string) => void;
  sendBuzz: () => void;
};

let room: Room | null = null;
let unbroadcast: (() => void) | null = null;
/** 學生端自己填的名字；連上老師的那一刻要拿它報到 */
let myName = "";
/** 自己的 peer id；學生端拿來算「我是第幾個按的」 */
let mySelfId = "";
export const getSelfId = () => mySelfId;

/**
 * 正常斷線（老師關連線、學生關分頁、手機息屏）在對方瀏覽器裡會讓 data channel
 * 收到 `RTCError: User-Initiated Abort, reason=Close called`，trystero 一律當成
 * peer error 用 console.error 印出來。功能上沒事，只是每斷一次就紅一行。
 * 這裡只濾掉這一種訊息，其他 trystero 的錯照印。
 */
let filtered = false;
function hushCloseNoise() {
  if (filtered) return;
  filtered = true;
  const original = console.error;
  console.error = (...args: unknown[]) =>
    /User-Initiated Abort|Close called/.test(args.map(String).join(" "))
      ? undefined
      : original(...args);
}

/**
 * 首次掃 QR 後才下載 signaling 模組，會把下載時間疊到 WebRTC 配對上。
 * 進學生頁時預載，真正加入時共用同一個 promise，不會多抓一次。
 */
let signalingModule: Promise<typeof import("trystero/nostr")> | null = null;
const loadSignaling = () =>
  (signalingModule ??= import("trystero/nostr"));
export const warmSignaling = () => void loadSignaling();

/**
 * 幾秒都沒有任何一台 relay 接受連線，就當作連不上。校園防火牆擋掉對外的
 * WebSocket 時就是這個狀況：房號看起來開好了，其實一張配對名片都沒送出去。
 */
export const RELAY_TIMEOUT_MS = 8000;

export function relayStatus(
  sockets: Record<string, { readyState: number }>,
  elapsedMs: number,
): RelayStatus {
  const OPEN = 1;
  if (Object.values(sockets).some((s) => s.readyState === OPEN)) return "up";
  return elapsedMs >= RELAY_TIMEOUT_MS ? "down" : "connecting";
}

/**
 * relay 沒有連上／斷掉的事件可以訂閱，只能自己看 socket。一秒一次夠用了，
 * 這個狀態只是拿來決定畫面上要顯示哪一句話。
 */
let relayTimer: ReturnType<typeof setInterval> | null = null;
/**
 * trystero 每台 relay 只重試 5 次（約一分鐘）就永久放棄，之後只能重整頁面，
 * 學校 wifi 卡久一點全班就回不來。所以重連一直按著暫停，斷掉的 socket 會排隊等，
 * 不消耗那 5 次；這裡每隔幾秒放行一次，讓排隊的重連，連上後 trystero 會自己重新訂閱。
 */
const RELAY_RETRY_MS = 5000;
function watchRelays({
  getRelaySockets,
  pauseRelayReconnection,
  resumeRelayReconnection,
}: Awaited<ReturnType<typeof loadSignaling>>) {
  if (relayTimer) clearInterval(relayTimer);
  const startedAt = Date.now();
  let retriedAt = startedAt;
  let reportedDown = false;
  const tick = () => {
    if (Date.now() - retriedAt >= RELAY_RETRY_MS) {
      retriedAt = Date.now();
      resumeRelayReconnection();
    }
    // 放行要等 microtask 才生效，下一個 task 再按回暫停。
    // 每秒都按：瀏覽器的 online 事件也會讓 trystero 解除暫停
    setTimeout(pauseRelayReconnection);
    const sockets: Record<string, WebSocket> = getRelaySockets();
    const status = relayStatus(sockets, Date.now() - startedAt);
    set({ relay: status });
    if (status === "up") reportedDown = false;
    if (status === "down" && !reportedDown) {
      reportedDown = true;
      Sentry.captureMessage("Scoreboard signaling relays unavailable", {
        level: "warning",
        tags: { feature: "scoreboard-buzz", phase: "relay-connect" },
        extra: {
          elapsedMs: Date.now() - startedAt,
          relayCount: Object.keys(sockets).length,
          socketStates: Object.values(sockets).map((socket) => socket.readyState),
        },
      });
    }
  };
  tick();
  relayTimer = setInterval(tick, 1000);
}

/**
 * data channel 正在關（息屏、切 App）時 send 會 reject InvalidStateError。
 * 訊息本來就靠重連後補送，丟掉這次即可，不讓它變成未處理的 rejection。
 */
const quiet = (sent: Promise<unknown>) => void sent.catch(() => {});

/** 立即送一次；部分瀏覽器的 data channel 剛打開時再補一次，避免漏掉狀態。 */
export const STATE_RETRY_MS = 150;
export function synchronizeNewPeer(
  send: () => void,
  schedule: (task: () => void, delay: number) => unknown = (task, delay) =>
    window.setTimeout(task, delay),
) {
  send();
  schedule(send, STATE_RETRY_MS);
}

/** 學生只有認得的老師仍在 peer 清單裡才算連線；其他學生不算。 */
export function isConnectedToHost(
  hostPeer: string | null,
  peers: Record<string, unknown>,
) {
  return hostPeer !== null && Object.hasOwn(peers, hostPeer);
}

// trystero 只在瀏覽器跑得動（WebRTC），動態載入避免進到 SSR 與首屏 bundle
async function connect(code: string, host: boolean) {
  hushCloseNoise();
  let phase: "load-signaling" | "join-room" = "load-signaling";
  let r: ReturnType<Awaited<ReturnType<typeof loadSignaling>>["joinRoom"]>;
  try {
    const signaling = await loadSignaling();
    const { joinRoom, selfId } = signaling;
    mySelfId = selfId;
    set({ relay: "connecting" });
    watchRelays(signaling);
    phase = "join-room";
    r = joinRoom(
      { appId: APP_ID, relayConfig: { urls: RELAYS, redundancy: RELAYS.length } },
      roomId(code),
    );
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
  const state = r.makeAction<{ open: boolean; order: Buzzer[] }>("state", {
    onMessage: host
      ? undefined
      : (s, { peerId }) => {
          hostPeer ??= peerId;
          if (peerId !== hostPeer) return;
          set({
            connected: isConnectedToHost(hostPeer, r.getPeers()),
            open: s.open,
            order: s.order,
          });
          // 暫停期間才打開舊 QR 的學生尚未被老師收進名單；恢復廣播時補報到。
          if (myName) quiet(join.send({ uid: myUid(), name: myName }));
        },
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

  const join = r.makeAction<JoinPayload>("join", {
    onMessage: host
      ? (payload, { peerId }) =>
          admit(peerId, payload)
      : undefined,
  });

  const buzz = r.makeAction<null>("buzz", {
    onMessage: host
      ? (_, { peerId }) => {
          const hand = handRaiser(get(), peerId);
          if (hand) return raiseHand(hand);
          const next = nextOrder(get(), peerId);
          if (!next) return;
          set({ order: next });
          onBuzzHandlers.forEach((fn) => fn(next.length));
        }
      : undefined,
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
    r.onPeerJoin = () => synchronizeNewPeer(broadcast);
    r.onPeerLeave = () =>
      pending.forEach(({ peerId, payload }) => admit(peerId, payload));
    // 刻意不處理 onPeerLeave：手機息屏、切 App 都會斷線，格子不能因此消失。
    // 學生重連時用名字認回同一格（見 addPlayer），分數才留得住。
  } else {
    // 剛 joinRoom 的當下還沒有任何 peer，這時候送出去的報到是丟進虛空。
    // 等老師那端真的連上再送一次（斷線重連也走這條）。
    // 斷線（息屏、切 App、換網路）之後 trystero 會自己重新配對，
    // 這裡只負責在重新連上時補送一次報到，並把狀態反映到畫面上。
    const sync = () =>
      set({ connected: isConnectedToHost(hostPeer, r.getPeers()) });
    r.onPeerJoin = () => {
      sync();
      if (myName) quiet(join.send({ uid: myUid(), name: myName }));
    };
    r.onPeerLeave = (peerId) => {
      if (peerId === hostPeer) hostPeer = null;
      sync();
      if (!hostPeer) set({ open: false });
    };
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

/** 報到訊息：uid 認人，name 只是顯示用 */
export interface JoinPayload {
  uid: string;
  name: string;
  [k: string]: string;
}

/**
 * 報到：同一個 uid 視為同一個人重新連線（息屏、切 App、重整），只更新 peer id
 * 與名字，保住他在名單裡的順位——順位就是計分板上的格子，換位置分數會跟著跑掉。
 * 不用名字認人：同名的兩個學生會互相擠掉，被擠掉的那個按鈴老師端不會顯示。
 */
export const MAX_PLAYERS = 40;

export function addPlayer(
  players: Buzzer[],
  peerId: string,
  raw: JoinPayload,
  /** 目前還連著的 peer；格子的主人還在線時，別人拿同一個 uid 來不能搶走 */
  online: Set<string> = new Set(),
): Buzzer[] {
  const name = String(raw.name).trim().slice(0, 12) || "同學";
  const uid = String(raw.uid);
  const owner = players.find((p) => p.uid === uid);
  if (owner) {
    if (owner.id !== peerId && online.has(owner.id)) return players;
    if (owner.id === peerId && owner.name === name) return players;
    return players.map((p) => (p === owner ? { ...p, id: peerId, name } : p));
  }
  // 計分板上限 40 組
  if (!uid || players.length >= MAX_PLAYERS) return players;
  return [...players, { id: peerId, uid, name }];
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
  if (relayTimer) clearInterval(relayTimer);
  relayTimer = null;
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
