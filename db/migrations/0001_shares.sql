-- 遊戲連結：某一刻的設定與題目，建立後內容不變（ADR-0002）
create table shares (
  id text primary key,
  unit text not null,
  -- 內容的 HMAC：同一份設定再分享時認得出來，不用解密比對
  digest bytea not null,
  payload bytea not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index shares_expires_at on shares (expires_at);
