import { searchParams, type PublicPage, type PublicSearch, type Reason } from "./public";

async function post(path: string, body: object) {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

/** 自己剛共享或收回過的時間：帶進網址，跳過 CDN 上舊的清單 */
let changedAt = 0;
export async function findPublic(search: PublicSearch): Promise<PublicPage> {
  const params = searchParams(search);
  if (changedAt) params.set("v", String(changedAt));
  const res = await fetch(`/api/public-banks?${params}`, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

/** 找過的留 5 分鐘：切來切去不用重等、也不用再問。只在記憶體，重新整理就是新的 */
const FRESH = 5 * 60_000;
type Search = Omit<PublicSearch, "after">;
const kept = new Map<string, { at: number; page: PublicPage }>();
const keyOf = ({ query, grade, subject, official, sort }: Search) => JSON.stringify([query, grade, subject, official, sort]);
export const keptPage = (search: Search) => {
  const hit = kept.get(keyOf(search));
  return hit && Date.now() - hit.at < FRESH ? hit.page : undefined;
};
export const keepPage = (search: Search, page: PublicPage) => void kept.set(keyOf(search), { at: Date.now(), page });
/** 自己剛共享或收回了，清單要跟著變 */
export const forgetKept = () => {
  kept.clear();
  changedAt = Date.now();
};

export const reportBank = (code: string, reason: Reason, note: string) => post("/api/public-banks/report", { code, reason, note });
