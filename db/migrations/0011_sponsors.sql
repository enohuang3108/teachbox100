-- 付過款的贊助名單。訂單留在 Redis、14–30 天自己過期；弄丟就補不回來的只有這張
create table sponsors (
  order_id text primary key,
  -- 本機、beta、正式站共用同一個資料庫：production、preview、development
  env text not null,
  name text not null,
  cups smallint not null,
  paid_at timestamptz not null,
  -- 名字不適合公開時藏起來（scripts/sponsors.mjs）
  hidden boolean not null default false
);
create index sponsors_env_paid_at on sponsors (env, paid_at desc);
