-- Better Auth 的四張表，欄位名稱照套件產生的（大小寫有差）
create table "user" ("id" text not null primary key, "name" text not null, "email" text not null unique, "emailVerified" boolean not null, "image" text, "createdAt" timestamptz default current_timestamp not null, "updatedAt" timestamptz default current_timestamp not null);
create table "session" ("id" text not null primary key, "expiresAt" timestamptz not null, "token" text not null unique, "createdAt" timestamptz default current_timestamp not null, "updatedAt" timestamptz not null, "ipAddress" text, "userAgent" text, "userId" text not null references "user" ("id") on delete cascade);
create table "account" ("id" text not null primary key, "accountId" text not null, "providerId" text not null, "userId" text not null references "user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz, "scope" text, "password" text, "createdAt" timestamptz default current_timestamp not null, "updatedAt" timestamptz not null);
create table "verification" ("id" text not null primary key, "identifier" text not null, "value" text not null, "expiresAt" timestamptz not null, "createdAt" timestamptz default current_timestamp not null, "updatedAt" timestamptz default current_timestamp not null);
create index "session_userId_idx" on "session" ("userId");
create index "account_userId_idx" on "account" ("userId");
create index "verification_identifier_idx" on "verification" ("identifier");

-- 老師的題庫與名單。payload 加密；null 是刪掉了，留著才能告訴其他裝置
create sequence library_rev;
create table library (
  user_id text not null references "user" (id) on delete cascade,
  kind text not null check (kind in ('bank', 'roster')),
  id text not null,
  payload bytea,
  -- 老師那台裝置上改動的時間（毫秒），兩台都改過時留比較新的
  updated_at bigint not null,
  -- 每次寫入都往上加，裝置記得自己看到哪裡，只拿之後的
  rev bigint not null default nextval('library_rev'),
  primary key (user_id, kind, id)
);
create index library_user_rev on library (user_id, rev);
