-- 我的課程跟題庫、名單放同一張表
alter table library drop constraint library_kind_check;
alter table library add constraint library_kind_check check (kind in ('bank', 'roster', 'lesson'));
