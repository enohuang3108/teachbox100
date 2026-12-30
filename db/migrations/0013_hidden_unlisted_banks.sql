-- 補 0012：隱藏或下架中、本來就沒有要公開的（沒有 public_banks 那一列，例如以前因為學生姓名擋下的），
-- 也不能留著「公開」，不然管理者放行後下次同步就公開了
update bank_shares s set choice = null
where choice = 'share' and not open and not exists (select 1 from public_banks p where p.user_id = s.user_id and p.bank_id = s.bank_id);
