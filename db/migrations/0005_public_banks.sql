-- 共享題庫（ADR-0002）：登入後題庫預設就在裡面，別的老師搜尋得到
alter table bank_shares
  -- open 是現在有沒有共享，由伺服器算；choice 是老師自己按的，沒按過是 null
  add column choice text check (choice in ('share', 'private')),
  -- 沒有共享的原因：自己選的、還沒問過、有學生姓名、別人的內容、題目太少、被檢舉在等管理者看、被下架
  add column reason text check (reason in ('private', 'unasked', 'names', 'copied', 'small', 'hidden', 'removed')),
  -- 這一版的雜湊（帶金鑰）：名稱、作者名稱、分類與公開的題目，改任何一項就是新版本。管理者審的是它
  add column seen bytea,
  -- 只含題目、忽略標點與順序的雜湊：只用來找題目相同的別份
  add column content bytea,
  -- 老師看過、確定不是學生的名字（帶金鑰的雜湊）。之後出現別的名字才再收回
  add column allowed text[] not null default '{}',
  -- 大家玩過幾局，不記是誰。收回再共享還在
  add column plays int not null default 0;
create index bank_shares_content on bank_shares (content);
alter table bank_shares alter column open set default false;
update bank_shares set open = false, reason = 'unasked';

-- 老師選的預設；null 是還沒問過，問之前什麼都不公開
alter table authors add column by_default boolean;
alter table authors alter column name set default '';

-- 為了搜尋不加密，所以只放清單與預覽要的；完整題目還是用代碼去讀 library。只有自己的題庫不會有這一列；
-- 被檢舉隱藏的還留著給管理者看，搜尋時用 bank_shares.open 擋掉
create table public_banks (
  user_id text not null,
  bank_id text not null,
  -- 照共享的先後排，也當分頁的位置
  seq bigint not null generated always as identity,
  title text not null,
  -- 0 是不分年級，-1 是老師沒填
  grade smallint not null check (grade between -1 and 6),
  subject text not null,
  easy int not null,
  normal int not null,
  hard int not null,
  -- 跟 bank_shares.plays 一樣，放這裡排序才用得到索引
  plays int not null,
  -- 前幾題
  sample jsonb not null,
  -- 名稱拆成單字與相鄰兩字：中文沒有空白可以斷詞，這樣找子字串才用得到索引
  terms text[] not null,
  primary key (user_id, bank_id),
  -- 刪除紀錄清掉、帳號刪除時一起消失
  foreign key (user_id, bank_id) references bank_shares (user_id, bank_id) on delete cascade
);
create index public_banks_seq on public_banks (seq desc);
create index public_banks_plays on public_banks (plays desc, seq desc);
create index public_banks_grade on public_banks (grade, seq desc);
create index public_banks_subject on public_banks (subject, seq desc);
create index public_banks_terms on public_banks using gin (terms);

create table bank_reports (
  user_id text not null,
  bank_id text not null,
  reporter_id text not null references "user" (id) on delete cascade,
  -- 檢舉的是哪一版
  seen bytea not null,
  content bytea not null,
  reason text not null,
  created_at timestamptz not null default now(),
  -- 管理者審過這一版了
  handled boolean not null default false,
  primary key (user_id, bank_id, reporter_id, seen),
  foreign key (user_id, bank_id) references bank_shares (user_id, bank_id) on delete cascade
);
create index bank_reports_reporter on bank_reports (reporter_id);

-- 大家玩過幾局先記在 Redis，每小時一桶，整批寫回來。寫過的桶記在這裡，重做一次也不會多算
create table play_batches (
  hour text primary key
);

-- 老師自己每份題庫玩過幾次，只有自己看得到。每台裝置送自己的累計數，留比較大的：重送不會多算，幾台加起來就是總數
create table my_plays (
  user_id text not null,
  kind text not null default 'bank' check (kind = 'bank'),
  bank_id text not null,
  device text not null,
  n int not null,
  primary key (user_id, bank_id, device),
  foreign key (user_id, kind, bank_id) references library (user_id, kind, id) on delete cascade
);


-- 擋下來的版本：hidden 是檢舉滿了在等管理者看，removed 是管理者下架。只留雜湊，不留內容與作者，
-- 也不跟著題庫或帳號刪除：刪掉重建、換帳號還是認得
create table blocked_banks (
  joined_id text not null,
  seen bytea not null,
  content bytea not null,
  state text not null check (state in ('hidden', 'removed')),
  created_at timestamptz not null default now(),
  primary key (joined_id, seen)
);
create index blocked_banks_seen on blocked_banks (seen);
create index blocked_banks_content on blocked_banks (content);

-- 管理者看過放行的版本
create table approved_banks (
  seen bytea primary key,
  created_at timestamptz not null default now()
);

-- 一個版本現在能不能共享，只在這裡判斷：下架 > 放行 > 隱藏。null 是沒有被擋。
-- 隱藏的有兩種：這份題庫有別的版本被擋過（改掉也要管理者看），或題目跟擋下的一樣
create function bank_verdict(joined text, version bytea, questions bytea) returns text language sql stable as $$
  select case
    when exists (select 1 from blocked_banks b where b.seen = version and b.state = 'removed') then 'removed'
    when exists (select 1 from approved_banks a where a.seen = version) then null
    when exists (select 1 from blocked_banks b where b.joined_id = joined) then 'hidden'
    when exists (select 1 from blocked_banks b where b.content = questions) then 'hidden'
  end
$$;

-- 別人加入的那一份要不要移除：這份題庫有版本被下架，而且現在這一版沒有被放行
create function bank_taken_down(joined text) returns boolean language sql stable as $$
  select exists (select 1 from blocked_banks b where b.joined_id = joined and b.state = 'removed')
    and not exists (
      select 1 from bank_shares s join approved_banks a on a.seen = s.seen
      where s.joined_id = joined and bank_verdict(s.joined_id, s.seen, s.content) is null
    )
$$;
