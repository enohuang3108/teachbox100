-- 題庫代碼（ADR-0002）。內容不另存一份：拿代碼讀的就是 library 裡作者自己的那一份
create table bank_shares (
  code text primary key,
  -- 加入的人手上的 id，由代碼算出來、推不回代碼；玩了幾局用它記
  joined_id text not null unique,
  user_id text not null,
  kind text not null default 'bank' check (kind = 'bank'),
  bank_id text not null,
  -- 作者關掉分享時是 false；代碼留著，重新開啟還是同一個
  open boolean not null default true,
  unique (user_id, bank_id),
  -- 刪除紀錄清掉、帳號刪除時代碼跟著消失
  foreign key (user_id, kind, bank_id) references library (user_id, kind, id) on delete cascade
);
-- 分享題庫時顯示的名字，作者自己填；沒填過就沒有這一列
create table authors (
  user_id text primary key references "user" (id) on delete cascade,
  name text not null
);
