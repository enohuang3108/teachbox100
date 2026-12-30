#!/usr/bin/env bash
# 在資料庫建一個只能讀的帳號 backup_reader，把它的連線字串交給下一個指令存成 GitHub secret（用法見 docs/backup.md 第 4 步）。重跑會換新密碼。
set -euo pipefail
: "${DATABASE_URL:?缺 DATABASE_URL}"
[[ -t 1 ]] && { echo "這支會輸出密碼，不要單獨跑，照 docs/backup.md 第 4 步整行貼" >&2; exit 1; }
[[ "$DATABASE_URL" =~ ^(postgres(ql)?://)[^@]+@(.+)$ ]] || { echo "看不懂這個 DATABASE_URL" >&2; exit 1; }
scheme="${BASH_REMATCH[1]}" rest="${BASH_REMATCH[3]/-pooler./.}"
export TARGET="${DATABASE_URL/-pooler./.}"
password=$(openssl rand -base64 36 | tr '+/' '-_')
docker run --rm -i -e TARGET postgres:18 sh -c 'psql "$TARGET" -v ON_ERROR_STOP=1 -q' >&2 <<SQL
begin;
select 'create role backup_reader' where not exists (select from pg_roles where rolname = 'backup_reader') \gexec
alter role backup_reader with login password '$password';
alter role backup_reader set default_transaction_read_only = on;
grant usage on schema public to backup_reader;
grant select on all tables in schema public to backup_reader;
grant select on all sequences in schema public to backup_reader;
-- 以後 migration 新加的表也讀得到
alter default privileges in schema public grant select on tables to backup_reader;
alter default privileges in schema public grant select on sequences to backup_reader;
-- 登入中的紀錄對這個帳號一律是空的，它的密碼外洩也不能冒用老師登入；其他帳號照常。
-- 不能直接收回 select：pg_dump 連只要表的結構都要能鎖表
alter table session enable row level security;
alter table verification enable row level security;
drop policy if exists not_for_backup on session;
drop policy if exists not_for_backup on verification;
create policy not_for_backup on session using (current_user <> 'backup_reader');
create policy not_for_backup on verification using (current_user <> 'backup_reader');
commit;
SQL
printf '%s' "${scheme}backup_reader:${password}@${rest}"
