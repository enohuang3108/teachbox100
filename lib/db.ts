// 連線字串只能在伺服器用
import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { Pool, type QueryResultRow } from "pg";

let pool: Pool | undefined;

/** 第一次查詢才連線：沒設 DATABASE_URL 時 build 與不用資料庫的頁面照常 */
export function db() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  if (!pool) {
    // Neon 閒置 5 分鐘會休眠，叫醒要多等一下
    pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 5_000, connectionTimeoutMillis: 10_000 });
    // 閒置連線被對方關掉時會丟 error，沒人接會讓整個 process 結束
    pool.on("error", (error) => console.error("[db] idle client", error));
    attachDatabasePool(pool);
  }
  return pool;
}

export type Query = <T extends QueryResultRow>(sql: string, params?: unknown[]) => Promise<{ rows: T[] }>;

/** 整段一起成功或一起取消 */
export async function transaction<T>(run: (query: Query) => Promise<T>): Promise<T> {
  const client = await db().connect();
  let broken: Error | undefined;
  try {
    await client.query("begin");
    const result = await run((sql, params) => client.query(sql, params));
    await client.query("commit");
    return result;
  } catch (error) {
    // 連 rollback 都失敗的連線不能放回去給別人用
    await client.query("rollback").catch((e: Error) => (broken = e));
    throw error;
  } finally {
    client.release(broken);
  }
}
