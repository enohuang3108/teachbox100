-- 課程的分享連結：有主人，可以收回，改了課程也是同一個網址。沒有主人的照舊，到期才失效
alter table shares
  add column user_id text references "user" (id) on delete cascade,
  add column lesson_id text,
  -- 分享那一刻課程與題庫是哪一版：課程清單用它看出要不要更新連結
  add column basis text,
  add constraint shares_owner check ((user_id is null) = (lesson_id is null));
-- 一堂課一個連結
create unique index shares_lesson on shares (user_id, lesson_id) where user_id is not null;
