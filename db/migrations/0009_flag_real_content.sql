-- 系統自動標記的版本，content 填的是版本雜湊，不會連帶到題目相同的別份。真正的題目雜湊放這裡，管理者下指令時才用。不能叫 questions：bank_verdict 的參數就叫這個，欄位會蓋過去
alter table flagged_versions add column real_content bytea;
