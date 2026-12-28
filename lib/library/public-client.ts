import type { PublicPage, PublicSearch, Reason } from "./public";

async function post(path: string, body: object) {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

export const findPublic = (search: PublicSearch): Promise<PublicPage> => post("/api/public-banks", search);
export const reportBank = (code: string, reason: Reason) => post("/api/public-banks/report", { code, reason });
