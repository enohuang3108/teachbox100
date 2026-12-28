import { create } from "zustand";
import * as Sentry from "@sentry/nextjs";
import {
  RELAYS, hushCloseNoise, loadSignaling, myUid, quiet, synchronizeNewPeer, watchRelays,
  type JoinPayload, type Member, type RelayStatus,
} from "@/lib/live-room";
import type { Cell } from "./game";
import { isTeacher, makeIdentity, makeNonce, type Proof } from "./identity";
import { takeSeat, type Snapshot } from "./team";

/**
 * 全線通車的連線：老師的電腦當主機，學生的平板加入。
 *
 * 學生用 passive 加入：不公告自己，只回應老師，所以平板之間不互連。
 * 全部互連的話 30 台要 400 多條連線，還要每台都畫 3D，平板撐不住。
 */

/** 發給一個學生的題目，不含答案 */
export type Ask = { id: number; kind: "tree" | "rock"; question: { id: string; text: string; type: string; options: string[] } };
/** 判好的結果；choice 是他選的 */
export type Verdict = { id: number; correct: boolean; choice: string; answer: string; explanation: string };
/** 只給一個學生的訊息。drop：那一格放開了（時間到、火車出事） */
export type Note =
  | { type: "you"; player: number }
  | ({ type: "ask" } & Ask)
  | ({ type: "verdict" } & Verdict)
  | { type: "drop"; id: number };

interface RailRoom {
  code: string | null;
  /** 老師端：放進 QR 的公鑰指紋 */
  seal: string | null;
  relay: RelayStatus;
  /** 老師端：報到過的人，順序決定工具顏色；斷線還留著，回來認得 */
  players: Member[];
  /** 老師端：現在連著幾個人 */
  online: number;
  /** 學生端；player 是第幾個加入的，-1 是老師還沒收到報到 */
  connected: boolean;
  player: number;
  snapshot: Snapshot | null;
}
const EMPTY: RailRoom = { code: null, seal: null, relay: "connecting", players: [], online: 0, connected: false, player: -1, snapshot: null };
export const useRailRoom = create<RailRoom>(() => EMPTY);
const set = useRailRoom.setState, get = useRailRoom.getState;

const APP_ID = "teachbox100-rail-rush";
const FEATURE = "rail-rush-room";

interface HostHandlers {
  onTap: (player: Member, cell: Cell) => void;
  onPull: (cell: Cell) => void;
  onAnswer: (player: Member, id: number, choice: string) => void;
  onLeave: (player: Member) => void;
}
let host: HostHandlers | null = null;
export const setHost = (handlers: HostHandlers | null) => void (host = handlers);
let onNote: ((note: Note) => void) | null = null;
export const setNoteHandler = (handler: typeof onNote) => void (onNote = handler);

type Link = {
  leave: () => void;
  publish?: () => void;
  note?: (uid: string, note: Note) => void;
  tap?: (cell: Cell) => void;
  pull?: (cell: Cell) => void;
  answer?: (id: number, choice: string) => void;
  join?: () => void;
};
let link: Link | null = null;
let stopRelays: (() => void) | null = null;
let myName = "";
/** 開房途中就離開頁面：開好的那間要收掉 */
let visit = 0;

async function enter(code: string, asHost: boolean) {
  hushCloseNoise();
  try {
    const signaling = await loadSignaling();
    stopRelays?.();
    stopRelays = watchRelays(signaling, { feature: FEATURE, unit: "Rail rush" }, (relay) => set({ relay }));
    return signaling.joinRoom(
      { appId: APP_ID, passive: !asHost, relayConfig: { urls: RELAYS, redundancy: RELAYS.length } },
      `${APP_ID}-${code}`,
    );
  } catch (error) {
    Sentry.captureException(error, { tags: { feature: FEATURE, role: asHost ? "host" : "player" } });
    throw error;
  }
}
type Entered = Awaited<ReturnType<typeof enter>>;
const actionsOf = (r: Entered) => ({
  state: r.makeAction<Snapshot>("state"),
  note: r.makeAction<Note>("note"),
  // 平板先出題、老師簽名，認得了才報到（見 identity.ts）
  who: r.makeAction<string>("who"),
  proof: r.makeAction<Proof>("proof"),
  join: r.makeAction<JoinPayload>("join"),
  tap: r.makeAction<Cell>("tap"),
  // 拆鐵軌跟「點這一格」分開：兩個人同時點同一格「＋」，慢的那個才不會變成拆掉
  pull: r.makeAction<Cell>("pull"),
  answer: r.makeAction<{ id: number; choice: string }>("answer"),
});

// ---------- 老師 ----------
let latest: Snapshot | null = null;
export async function openRoom() {
  if (link && get().code) return;
  const mine = ++visit;
  const identity = await makeIdentity();
  if (mine !== visit) return;
  const { code, seal } = identity;
  const r = await enter(code, true);
  if (mine !== visit) return void r.leave();
  const act = actionsOf(r), self = r.getSelf();
  const online = () => new Set(Object.keys(r.getPeers()));
  const count = () => { const on = online(); set({ online: get().players.filter((p) => on.has(p.id)).length }); };
  const by = (peerId: string) => get().players.find((p) => p.id === peerId);
  // 舊連線還沒斷乾淨時先記著，斷了再補收
  const waiting = new Map<string, JoinPayload>();
  const admit = (peerId: string, payload: JoinPayload) => {
    set({ players: takeSeat(get().players, peerId, payload, online()) });
    const player = get().players.findIndex((p) => p.id === peerId);
    if (player < 0) return void waiting.set(peerId, payload);
    waiting.delete(peerId);
    count();
    quiet(act.note.send({ type: "you", player }, { target: peerId }));
    if (latest) quiet(act.state.send(latest, { target: peerId }));
  };
  act.who.onMessage((nonce, { peerId }) =>
    quiet(self.then((me) => identity.prove(String(nonce), me.peerId, peerId)).then((proof) => act.proof.send(proof, { target: peerId }))));
  act.join.onMessage((payload, { peerId }) => admit(peerId, payload));
  act.tap.onMessage((cell, { peerId }) => { const p = by(peerId); if (p) host?.onTap(p, { x: Number(cell.x), y: Number(cell.y) }); });
  act.pull.onMessage((cell, { peerId }) => { if (by(peerId)) host?.onPull({ x: Number(cell.x), y: Number(cell.y) }); });
  act.answer.onMessage(({ id, choice }, { peerId }) => { const p = by(peerId); if (p) host?.onAnswer(p, Number(id), String(choice)); });
  r.onPeerLeave(({ peerId }) => {
    const gone = by(peerId);
    waiting.delete(peerId);
    if (gone) host?.onLeave(gone);
    count();
    waiting.forEach((payload, id) => admit(id, payload));
  });
  link = {
    leave: () => void r.leave(),
    publish: () => latest && quiet(act.state.send(latest)),
    note: (uid, note) => { const p = get().players.find((one) => one.uid === uid); if (p && online().has(p.id)) quiet(act.note.send(note, { target: p.id })); },
  };
  set({ code, seal });
}

/** 好幾個人同時動作時併成一次送 */
const PUBLISH_MS = 80;
let publishing: ReturnType<typeof setTimeout> | null = null;
export function publish(snapshot: Snapshot) {
  latest = snapshot;
  publishing ??= setTimeout(() => { publishing = null; link?.publish?.(); }, PUBLISH_MS);
}
export const sendNote = (uid: string, note: Note) => link?.note?.(uid, note);

export function leaveRoom() {
  visit++;
  if (publishing) clearTimeout(publishing);
  publishing = null;
  stopRelays?.();
  link?.leave();
  stopRelays = link = latest = null;
  set(EMPTY, true);
}

let leaving: ReturnType<typeof setTimeout> | undefined;
/** 頁面掛著時留在房間，離開才關。StrictMode 在開發時會先卸載再掛上，所以晚一拍、掛回來就取消 */
export function stayInRoom() {
  clearTimeout(leaving);
  return () => {
    leaving = setTimeout(leaveRoom, 0);
  };
}

// ---------- 學生 ----------
export async function joinRoom(code: string, name: string, seal?: string) {
  myName = name;
  if (link) return link.join?.();
  const mine = ++visit;
  const r = await enter(code, false);
  if (mine !== visit) return void r.leave();
  const act = actionsOf(r);
  const self = r.getSelf();
  /** 證明過自己是老師的那條連線；斷線就重新認 */
  let teacher: string | null = null;
  /** 老師這次連線回過「你是第幾個」了沒 */
  let seated = false;
  const nonces = new Map<string, string>();
  // 報到只給老師：身分 id 不能讓別的裝置看到，不然會被冒用
  const join = () => { if (teacher) quiet(act.join.send({ uid: myUid(), name: myName }, { target: teacher })); };
  r.onPeerJoin(({ peerId }) => {
    const nonce = makeNonce();
    nonces.set(peerId, nonce);
    synchronizeNewPeer(() => quiet(act.who.send(nonce, { target: peerId })));
  });
  act.proof.onMessage(async (proof, { peerId }) => {
    const nonce = nonces.get(peerId);
    // 已經有老師、而且還連著，就不換人
    if (teacher || !nonce) return;
    nonces.set(peerId, ""); // 一題只驗一次
    if (!(await isTeacher({ code, seal }, proof, nonce, peerId, (await self).peerId))) return;
    if (teacher || nonces.get(peerId) !== "") return; // 驗到一半有老師了，或這台斷線了
    teacher = peerId;
    join();
  });
  act.state.onMessage((snapshot, { peerId }) => {
    if (peerId !== teacher) return;
    set({ snapshot, connected: true });
    if (!seated) join(); // 老師收到報到才會回第幾個；還沒回就再送
  });
  act.note.onMessage((note, { peerId }) => {
    if (peerId !== teacher) return;
    if (note.type === "you") {
      seated = true;
      set({ player: note.player });
    } else onNote?.(note);
  });
  r.onPeerLeave(({ peerId }) => {
    nonces.delete(peerId);
    if (peerId !== teacher) return;
    teacher = null;
    seated = false;
    set({ connected: false });
  });
  link = {
    leave: () => void r.leave(),
    join,
    tap: (cell) => { if (teacher) quiet(act.tap.send(cell, { target: teacher })); },
    pull: (cell) => { if (teacher) quiet(act.pull.send(cell, { target: teacher })); },
    answer: (id, choice) => { if (teacher) quiet(act.answer.send({ id, choice }, { target: teacher })); },
  };
  set({ code });
}
export const sendTap = (cell: Cell) => link?.tap?.(cell);
export const sendPull = (cell: Cell) => link?.pull?.(cell);
export const sendAnswer = (id: number, choice: string) => link?.answer?.(id, choice);
