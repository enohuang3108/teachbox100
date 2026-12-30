-- 題庫多一種狀態：有連結的人才能用（open 但不列在 public_banks）。'share' 是公開，名字留著不改：跑完這支到新版上線之間，舊版還在用
alter table bank_shares drop constraint bank_shares_choice_check;
alter table bank_shares add constraint bank_shares_choice_check check (choice in ('share', 'link', 'private'));
-- 新的題庫改成預設只有自己；以前跟著預設公開的記成自己選的，才不會下次同步就收回
update bank_shares set choice = 'share' where choice is null and (open or reason in ('hidden', 'removed'));
