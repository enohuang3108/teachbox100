import "server-only";
import * as Sentry from "@sentry/nextjs";
import { REASONS, type Reason } from "./public";
import { printable } from "./text";

/** 有人檢舉：告訴管理者，由他決定要不要停用（scripts/public-banks.mjs）。同一版合成一個問題。檢舉的是誰不送出去 */
export async function tellAdmin({ title, hash, reason, note, people }: { title: string; hash: string; reason: Reason; note: string; people: number }) {
  // 檢舉的就是學生姓名時，名稱與說明很可能帶著它：不送出去，用指令看
  const secret = reason === "privacy";
  try {
    Sentry.captureMessage(`檢舉共享題庫：${secret ? "有學生姓名或個資" : printable(title)}`, {
      level: "error", // 新的問題才會寄信
      tags: { feature: "bank-report", reason },
      fingerprint: ["bank-report", hash],
      extra: {
        原因: REASONS[reason],
        說明: secret ? "可能有學生姓名，用下面的指令看" : printable(note),
        檢舉人數: people,
        看內容: "node scripts/public-banks.mjs",
        先停用: `node scripts/public-banks.mjs hide ${hash}`,
        下架: `node scripts/public-banks.mjs remove ${hash}`,
      },
    });
    await Sentry.flush(2_000);
  } catch (error) {
    // 檢舉已經記在資料庫，通知沒送到不算失敗
    console.error("[public-banks] tell admin failed", error);
  }
}
