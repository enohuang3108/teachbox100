/**
 * 審核共享題庫（規則與狀態表在 docs/shared-bank-review.md）。伺服器的檢舉、scripts/public-banks.mjs 與測試共用，所以是不靠別的檔的 .mjs。
 * query 跟 pg 的 client.query 一樣；會寫的都要在交易裡叫。
 * @typedef {(sql: string, params?: unknown[]) => Promise<{ rows: any[] }>} Query
 */

const LIVE = "join library l on l.user_id = s.user_id and l.kind = s.kind and l.id = s.bank_id and l.payload is not null";

/** 內容已經不是管理者看過的那一版 */
export class Changed extends Error {}

/**
 * 標記或下架之後，把受影響、還共享中的題庫停下來，並標記它們現在這一版。回傳停了哪些
 * @param {Query} query @param {string[]} ids @param {Uint8Array[]} contents @returns {Promise<string[]>}
 */
export async function hold(query, ids, contents) {
  const { rows } = await query(
    `update bank_shares s set open = false, reason = bank_verdict(s.joined_id, s.seen, s.content)
     where s.open and (s.joined_id = any($1) or s.content = any($2::bytea[])) and bank_verdict(s.joined_id, s.seen, s.content) is not null
     returning s.joined_id, s.seen, s.content`,
    [ids, contents],
  );
  for (const v of rows) await query("insert into flagged_versions (joined_id, seen, content) values ($1, $2, $3) on conflict do nothing", [v.joined_id, v.seen, v.content]);
  return rows.map((v) => v.joined_id);
}

/**
 * 管理者要看的版本。被檢舉後改過內容的也列出來（edited），不然改一個字就躲掉了。payload 只給「沒被擋的話就會公開」的（有 public_banks 那一列）：
 * 老師設成只有自己、或只給有連結的人的，只有雜湊與狀態。gone 是已經改掉或刪掉、還沒審的
 * @param {Query} query
 */
export async function versions(query) {
  const { rows: live } = await query(
    `select encode(s.seen, 'hex') as hash, s.joined_id, s.user_id, s.bank_id, s.code, s.plays, bank_verdict(s.joined_id, s.seen, s.content) as state,
       case when p.user_id is not null then coalesce(s.published, l.payload) end as payload, case when p.user_id is not null then a.name end as name,
       exists (select 1 from reviewed_versions v where v.seen = s.seen and v.state = 'approved') as approved,
       coalesce((select array_agg(r.reason order by r.created_at) from bank_reports r where r.user_id = s.user_id and r.bank_id = s.bank_id and not r.handled), '{}') as reasons,
       coalesce((select array_agg(coalesce(r.note, '') order by r.created_at) from bank_reports r where r.user_id = s.user_id and r.bank_id = s.bank_id and not r.handled), '{}') as notes,
       exists (select 1 from bank_reports r where r.user_id = s.user_id and r.bank_id = s.bank_id and r.seen <> s.seen and not r.handled) as edited
     from bank_shares s ${LIVE}
     left join public_banks p on p.user_id = s.user_id and p.bank_id = s.bank_id
     left join authors a on a.user_id = s.user_id
     where exists (select 1 from flagged_versions f where f.joined_id = s.joined_id and f.seen = s.seen)
       or exists (select 1 from bank_reports r where r.user_id = s.user_id and r.bank_id = s.bank_id and not r.handled)
     order by s.joined_id`,
  );
  const { rows: gone } = await query(
    `select encode(f.seen, 'hex') as hash, f.joined_id from flagged_versions f
     where not exists (select 1 from reviewed_versions v where v.seen = f.seen)
       and not exists (select 1 from bank_shares s ${LIVE} where s.joined_id = f.joined_id and s.seen = f.seen)
     order by f.created_at`,
  );
  return [
    ...live.filter((v) => v.state || v.reasons.length).map((v) => ({ ...v, gone: false })),
    ...gone.map((v) => ({ ...v, state: "hidden", payload: null, name: null, approved: false, reasons: [], notes: [], edited: false, gone: true })),
  ];
}

/**
 * 跟這個雜湊有關的題庫：現在是這一版的、被標記過的、只剩檢舉紀錄的。先鎖住 bank_shares 再看，看到的才是最後的樣子。
 * 沒有一份現在是這一版、但有題庫還在時丟 Changed；old 是確定要處理已經改掉的那一版
 * @param {Query} query @param {string} hash @param {boolean} old
 */
async function pick(query, hash, old) {
  if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error("要完整的 64 碼雜湊，從清單複製");
  const seen = Buffer.from(hash, "hex");
  const related = `select joined_id, content from bank_shares where seen = $1
    union select joined_id, coalesce(real_content, content) from flagged_versions where seen = $1
    union select s.joined_id, r.content from bank_reports r join bank_shares s on s.user_id = r.user_id and s.bank_id = r.bank_id where r.seen = $1`;
  await query(`select 1 from bank_shares where joined_id in (select joined_id from (${related}) x) order by joined_id for update`, [seen]);
  const { rows } = await query(related, [seen]);
  if (!rows.length) throw new Error("找不到這個版本，請重新列一次");
  const ids = [...new Set(rows.map((v) => v.joined_id))];
  const { rows: live } = await query(`select s.seen = $2 as same from bank_shares s ${LIVE} where s.joined_id = any($1)`, [ids, seen]);
  if (live.length && !live.some((v) => v.same) && !old) throw new Changed("內容已經改過，請重看");
  return { seen, ids, content: rows[0].content };
}

/** @param {Query} query @param {Buffer} seen @param {"approved" | "removed"} state */
async function decide(query, seen, state) {
  await query("insert into reviewed_versions (seen, state) values ($1, $2) on conflict (seen) do update set state = excluded.state, created_at = now()", [seen, state]);
  // 檢舉之後作者改過的，看過現在這一版也算處理完
  await query("update bank_reports r set handled = true where r.seen = $1 or exists (select 1 from bank_shares s where s.user_id = r.user_id and s.bank_id = r.bank_id and s.seen = $1)", [seen]);
}

/**
 * 放行看過的那一版。只有現在正是這一版、又沒有別的原因不能共享的，馬上恢復
 * @param {Query} query @param {string} hash
 */
export async function restore(query, hash, { old = false } = {}) {
  const { seen, ids } = await pick(query, hash, old);
  await decide(query, seen, "approved");
  await query(
    `update bank_shares s set open = true, reason = null where s.seen = $1 and s.reason in ('hidden', 'removed')
       and (s.choice = 'link' or exists (select 1 from public_banks p where p.user_id = s.user_id and p.bank_id = s.bank_id))`,
    [seen],
  );
  return { changed: ids };
}

/**
 * 先停用看過的那一版，等看清楚再決定：找不到、代碼也停，但別人加入的那份留著。題目相同的別份也先停，回傳它們的雜湊
 * @param {Query} query @param {string} hash
 */
export async function hide(query, hash, { old = false } = {}) {
  const { seen, ids, content } = await pick(query, hash, old);
  await query("delete from reviewed_versions where seen = $1 and state = 'approved'", [seen]);
  await query("insert into flagged_versions (joined_id, seen, content) select id, $2, $3 from unnest($1::text[]) as t (id) on conflict (joined_id, seen) do update set content = excluded.content", [ids, seen, content]);
  await query("update bank_shares s set open = false, reason = 'hidden' where seen = $1 and bank_verdict(s.joined_id, s.seen, s.content) = 'hidden'", [seen]);
  const held = await hold(query, ids, [content]);
  const { rows } = await query("select encode(seen, 'hex') as hash from bank_shares where joined_id = any($1) and seen <> $2 order by joined_id", [held, seen]);
  return { changed: [...new Set([...ids, ...held])], others: rows.map((v) => v.hash) };
}

/**
 * 下架看過的那一版：有關的每一份，加入的人都要移除。題目相同的別份只隱藏等審，回傳它們的雜湊
 * @param {Query} query @param {string} hash
 */
export async function remove(query, hash, { old = false } = {}) {
  const { seen, ids, content } = await pick(query, hash, old);
  await decide(query, seen, "removed");
  await query("insert into flagged_versions (joined_id, seen, content) select id, $2, $3 from unnest($1::text[]) as t (id) on conflict (joined_id, seen) do update set content = excluded.content", [ids, seen, content]);
  await query("update bank_shares set open = false, reason = 'removed' where seen = $1", [seen]);
  const held = await hold(query, ids, [content]);
  const { rows } = await query("select encode(seen, 'hex') as hash from bank_shares where joined_id = any($1) and seen <> $2 order by joined_id", [held, seen]);
  return { changed: [...new Set([...ids, ...held])], others: rows.map((v) => v.hash) };
}
