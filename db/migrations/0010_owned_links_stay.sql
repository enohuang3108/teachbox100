-- 登入後分享的課程老師自己關得掉，不用到期：沒有期限的是 null。沒登入的照舊一年
alter table shares alter column expires_at drop not null;
update shares set expires_at = null where user_id is not null;
