-- 公開或分享中的題庫，作者改了但選「先不要」時，別人看到的那一版：密文與那時的 rev。null 是跟作者的一樣，平常只存一份
alter table bank_shares add column published bytea, add column published_rev bigint, add constraint bank_shares_published check ((published is null) = (published_rev is null));
