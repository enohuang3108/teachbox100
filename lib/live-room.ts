/**
 * 老師開房、學生掃 QR 加入的共用部分：計分板搶答（lib/scoreboard/buzz.ts）與全線通車多人（lib/rail-rush/room.ts）。
 *
 * 沒有自己的伺服器，走 trystero 的 WebRTC 房間：配對訊息借用公開的 nostr relay，真正的封包是裝置對裝置直連。
 */
import * as Sentry from "@sentry/nextjs";

/** connecting = 還在連；up = 至少一台通了；down = 全連不上 */
export type RelayStatus = "connecting" | "up" | "down";

export interface Member {
  /** trystero 的 peer id，只在這一次連線有效 */
  id: string;
  /** 學生裝置上固定不變的 id；重連要靠它認回同一格 */
  uid: string;
  name: string;
  // trystero 的 payload 必須是純 JSON，多這行才過得了它的型別
  [k: string]: string;
}

// 去掉容易看錯的 0/O/1/I，老師要口述代號時才不會念錯
export const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const makeCode = () =>
  Array.from(
    { length: 4 },
    () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)],
  ).join("");

/**
 * 學生的身分 id。名字不能當身分：教室裡兩個小明、或兩個都沒填名字
 * （都變「同學」），用名字認人會把前一個人擠掉，他按鈴老師就看不到。
 *
 * 一台裝置一份（localStorage）：關掉分頁再重掃還是認回同一格，分數留得住。
 * 同一台裝置開兩個分頁的情形由 claimDevice() 擋掉，不會兩個分頁共用這個 id。
 */
const UID_KEY = "buzz-uid";
export const myUid = () => {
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
export const RELAYS = [
  "wss://nostr-01.yakihonne.com",
  "wss://bucket.coracle.social",
  "wss://purplerelay.com",
  "wss://nos.lol",
  "wss://relay.snort.social",
  "wss://relay.primal.net",
];
/**
 * 正常斷線（老師關連線、學生關分頁、手機息屏）在對方瀏覽器裡會讓 data channel
 * 收到 `RTCError: User-Initiated Abort, reason=Close called`，trystero 一律當成
 * peer error 用 console.error 印出來。功能上沒事，只是每斷一次就紅一行。
 * 這裡只濾掉這一種訊息，其他 trystero 的錯照印。
 */
let filtered = false;
export function hushCloseNoise() {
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
let signalingModule: Promise<typeof import("trystero")> | null = null;
export const loadSignaling = () => {
  // trystero 0.27 會用到，iOS 17.3 與 Chrome 118 以前沒有，學校舊手機會整個連不上
  Promise.withResolvers ??= function withResolvers<T>() {
    let resolve!: (value: T | PromiseLike<T>) => void;
    let reject!: (reason?: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  };
  return (signalingModule ??= import("trystero"));
};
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

/** trystero 斷線越久重試間隔越長（最長一分鐘），學生不想等，固定每 5 秒叫它試一次 */
const RELAY_RETRY_MS = 5000;
/**
 * relay 沒有連上／斷掉的事件可以訂閱，只能自己看 socket。一秒一次夠用了，
 * 這個狀態只是拿來決定畫面上要顯示哪一句話。回傳停止的函式。
 */
export function watchRelays(
  { getRelaySockets, setRelayConnectivity }: Awaited<ReturnType<typeof loadSignaling>>,
  /** 送 Sentry 時標明是哪個單元；unit 寫進訊息，改字會讓既有的 issue 斷成兩個 */
  { feature, unit }: { feature: string; unit: string },
  onStatus: (relay: RelayStatus) => void,
) {
  const startedAt = Date.now();
  let retriedAt = startedAt;
  let reportedDown = false;
  const tick = () => {
    if (Date.now() - retriedAt >= RELAY_RETRY_MS) {
      retriedAt = Date.now();
      setRelayConnectivity("online");
    }
    const sockets: Record<string, WebSocket> = getRelaySockets();
    const status = relayStatus(sockets, Date.now() - startedAt);
    onStatus(status);
    if (status === "up") reportedDown = false;
    if (status === "down" && !reportedDown) {
      reportedDown = true;
      Sentry.captureMessage(`${unit} signaling relays unavailable`, {
        level: "warning",
        tags: { feature, phase: "relay-connect" },
        extra: {
          elapsedMs: Date.now() - startedAt,
          relayCount: Object.keys(sockets).length,
          socketStates: Object.values(sockets).map((socket) => socket.readyState),
        },
      });
    }
  };
  tick();
  const timer = setInterval(tick, 1000);
  return () => clearInterval(timer);
}

/**
 * data channel 正在關（息屏、切 App）時 send 會 reject InvalidStateError。
 * 訊息本來就靠重連後補送，丟掉這次即可，不讓它變成未處理的 rejection。
 */
export const quiet = (sent: Promise<unknown>) => void sent.catch(() => {});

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
  players: Member[],
  peerId: string,
  raw: JoinPayload,
  /** 目前還連著的 peer；格子的主人還在線時，別人拿同一個 uid 來不能搶走 */
  online: Set<string> = new Set(),
): Member[] {
  const name = String(raw.name).trim().slice(0, 12) || "同學";
  const uid = String(raw.uid);
  // 一條連線一個身分：不能換 uid 多佔名額，也不能頂替斷線的同學
  if (players.some((p) => p.id === peerId && p.uid !== uid)) return players;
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
