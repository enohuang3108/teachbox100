/**
 * 審核共享題庫的規則，scripts/public-banks.mjs 與 lib/library/review.test.ts 共用。
 * 審的是「一個版本」，用 seen 雜湊代表；恢復與下架只對管理者剛剛看過的那個雜湊生效。
 * query 跟 pg 的 client.query 一樣；restore、remove 要在交易裡叫。
 */

/** 內容已經不是管理者看過的那一版 */
export class Changed extends Error {}

/** 要看的版本：等審的、有新檢舉的、已下架的。gone 是內容已經改掉或刪掉、只剩雜湊 */
export async function versions(query) {
  const { rows: live } = await query(
    `select encode(s.seen, 'hex') as hash, s.joined_id, s.user_id, s.bank_id, s.code, s.plays, a.name, l.payload,
       bank_verdict(s.joined_id, s.seen, s.content) as state,
       exists (select 1 from approved_banks x where x.seen = s.seen) as approved,
       coalesce((select array_agg(r.reason order by r.created_at) from bank_reports r where r.user_id = s.user_id and r.bank_id = s.bank_id and r.seen = s.seen and not r.handled), '{}') as reasons
     from bank_shares s
     join library l on l.user_id = s.user_id and l.kind = s.kind and l.id = s.bank_id and l.payload is not null
     left join authors a on a.user_id = s.user_id
     order by s.joined_id`,
  );
  const { rows: gone } = await query(
    `select encode(b.seen, 'hex') as hash, b.joined_id, b.state from blocked_banks b
     where not exists (select 1 from bank_shares s join library l on l.user_id = s.user_id and l.kind = s.kind and l.id = s.bank_id and l.payload is not null where s.joined_id = b.joined_id and s.seen = b.seen)
     order by b.created_at`,
  );
  return [...live.filter((v) => v.state || v.reasons.length).map((v) => ({ ...v, gone: false })), ...gone.map((v) => ({ ...v, reasons: [], approved: false, gone: true }))];
}

/** 找到這個雜湊並鎖住。題庫還在、但已經是別的版本時丟 Changed；old 是確定要處理只剩雜湊的舊版本 */
async function pick(query, hash, old) {
  if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error("要完整的 64 碼雜湊，從清單複製");
  const seen = Buffer.from(hash, "hex");
  const { rows } = await query("select user_id, bank_id, joined_id, seen, content from bank_shares where seen = $1 order by joined_id for update", [seen]);
  if (rows.length) return { seen, banks: rows };
  const { rows: past } = await query(
    "select joined_id, seen, content from blocked_banks where seen = $1 union select s.joined_id, r.seen, r.content from bank_reports r join bank_shares s on s.user_id = r.user_id and s.bank_id = r.bank_id where r.seen = $1",
    [seen],
  );
  if (!past.length) throw new Error("找不到這個版本，請重新列一次");
  const { rows: now } = await query("select 1 from bank_shares s join library l on l.user_id = s.user_id and l.kind = s.kind and l.id = s.bank_id and l.payload is not null where s.joined_id = any($1)", [past.map((v) => v.joined_id)]);
  if (now.length && !old) throw new Changed("內容已經改過，請重看");
  return { seen, banks: past };
}

/** 恢復看過的那一版。別的版本、別人的紀錄都不動 */
export async function restore(query, hash, { old = false } = {}) {
  const { seen, banks } = await pick(query, hash, old);
  const ids = banks.map((b) => b.joined_id);
  await query("insert into approved_banks (seen) values ($1) on conflict do nothing", [seen]);
  await query("delete from blocked_banks where seen = $1", [seen]);
  await query("update bank_reports set handled = true where seen = $1", [seen]);
  // 公開那一列還在，就是沒有別的原因不能共享：馬上放回去。下架過的沒有那一列，等作者下次同步
  await query(
    `update bank_shares s set open = true, reason = null from public_banks p
     where p.user_id = s.user_id and p.bank_id = s.bank_id and s.seen = $1 and s.reason = 'hidden' and bank_verdict(s.joined_id, s.seen, s.content) is null`,
    [seen],
  );
  return { changed: ids };
}

/** 下架看過的那一版。題目相同的別份只隱藏、等審，回傳它們的雜湊 */
export async function remove(query, hash, { old = false } = {}) {
  const { seen, banks } = await pick(query, hash, old);
  const ids = banks.map((b) => b.joined_id);
  for (const b of banks)
    await query("insert into blocked_banks (joined_id, seen, content, state) values ($1, $2, $3, 'removed') on conflict (joined_id, seen) do update set state = 'removed'", [b.joined_id, b.seen, b.content]);
  await query("delete from approved_banks where seen = $1", [seen]);
  await query("update bank_reports set handled = true where seen = $1", [seen]);
  await query("delete from public_banks p using bank_shares s where p.user_id = s.user_id and p.bank_id = s.bank_id and s.seen = $1", [seen]);
  await query("update bank_shares set open = false, reason = 'removed' where seen = $1", [seen]);
  const { rows: others } = await query(
    `update bank_shares s set open = false, reason = 'hidden'
     where s.content = any($1::bytea[]) and s.seen <> $2 and s.open and bank_verdict(s.joined_id, s.seen, s.content) = 'hidden' returning s.joined_id, encode(s.seen, 'hex') as hash`,
    [banks.map((b) => b.content), seen],
  );
  return { changed: [...ids, ...others.map((o) => o.joined_id)], others: others.map((o) => o.hash) };
}
