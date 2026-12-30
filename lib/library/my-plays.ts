import { MAX_BANKS } from "@/lib/questions/library";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { PLAY_GAP } from "./bank-code";
import { MAX_PLAYS, type DevicePlays } from "./items";
import { followOtherTabs, useSyncState } from "./state";

interface BankPlays {
  /** 這台裝置的代號，登出就換新的 */
  device: string;
  /** 在這台玩過幾次，只加不減 */
  counts: Record<string, number>;
  /** 伺服器已經收下這台的幾次 */
  sent: Record<string, number>;
  /** 帳號裡其他裝置加起來幾次 */
  others: Record<string, number>;
  /** 上次開始的時間 */
  last: Record<string, number>;
}
const EMPTY: BankPlays = { device: "", counts: {}, sent: {}, others: {}, last: {} };

/** 我用每份題庫玩過幾次。跟題庫分開存：玩一局不能讓題庫變成「改過了」 */
export const useBankPlays = create<BankPlays>()(persist(() => EMPTY, { name: "bank-plays" }));
followOtherTabs(useBankPlays);

/** 開始了一局；幾分鐘內重複開始的回 false，不算 */
export function notePlay(id: string, now = Date.now()) {
  const { counts, last, device } = useBankPlays.getState();
  if (Math.abs(now - (last[id] ?? 0)) < PLAY_GAP) return false;
  useBankPlays.setState({ device: device || crypto.randomUUID(), counts: { ...counts, [id]: Math.min(MAX_PLAYS, (counts[id] ?? 0) + 1) }, last: { ...last, [id]: now } });
  return true;
}

/** 這次同步要帶的：這台的累計數。送幾次都一樣，伺服器留比較大的。一次最多收 50 份，多的整包會被退，還沒送過的先送 */
export function takePlays(ids: string[]): DevicePlays | undefined {
  const { device, counts, sent } = useBankPlays.getState();
  const played = ids.filter((id) => counts[id]);
  const fresh = played.filter((id) => counts[id] !== sent[id]);
  const mine = Object.fromEntries([...new Set([...fresh, ...played])].slice(0, MAX_BANKS).map((id) => [id, counts[id]]));
  return Object.keys(mine).length ? { device, counts: mine } : undefined;
}

/** 伺服器回的 totals 含這台送過的，扣掉才是別台的；送出之後又玩的還在 counts 裡 */
export function landed(plays: DevicePlays | undefined, totals: Record<string, number> = {}) {
  const sent = { ...useBankPlays.getState().sent, ...plays?.counts };
  useBankPlays.setState({ sent, others: Object.fromEntries(Object.entries(totals).map(([id, n]) => [id, Math.max(0, n - (sent[id] ?? 0))])) });
}

export const resetPlays = (counts: BankPlays["counts"] = {}) => useBankPlays.setState({ ...EMPTY, device: Object.keys(counts).length ? crypto.randomUUID() : "", counts });

/** 我玩過幾次 */
export const useMyPlays = (id: string) => useBankPlays((s) => (s.counts[id] ?? 0) + (s.others[id] ?? 0));
