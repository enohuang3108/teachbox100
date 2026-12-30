-- 題庫多一種狀態：有連結的人才能用（open 但不列在 public_banks）。'share' 是公開，名字留著不改：跑完這支到新版上線之間，舊版還在用
alter table bank_shares drop constraint bank_shares_choice_check;
alter table bank_shares add constraint bank_shares_choice_check check (choice in ('share', 'link', 'private'));
-- 新的題庫改成預設只有自己；以前跟著預設公開的記成自己選的，才不會下次同步就收回
-- 隱藏、下架的只算原本會公開的（有 public_banks 那一列），管理者放行時不能把沒要公開的放出去
update bank_shares s set choice = 'share' where choice is null and (open or (reason in ('hidden', 'removed') and exists (select 1 from public_banks p where p.user_id = s.user_id and p.bank_id = s.bank_id)));
-- 按過共享、但因為有學生姓名或題目太少沒放出去的：不再比對姓名了，留著的話下次一改就會公開，老師卻沒有看到提醒
update bank_shares set choice = null where choice = 'share' and not open and reason not in ('hidden', 'removed');
-- 「預設共享」不用了。關掉它，上線前後或退回舊版時，舊的程式才不會把只有自己、有連結的人的題庫公開
update authors set by_default = false where by_default;
