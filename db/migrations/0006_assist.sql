-- 老師的預設輔助設定（朗讀開關、語速、注音），換裝置也記得；null 是沒設過
alter table authors add column assist jsonb;
