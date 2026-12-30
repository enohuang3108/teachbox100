#!/usr/bin/env bash
# 解開從 Google Drive 下載的備份：./decrypt.sh ~/Downloads/2027-01-05-031700.dump.age
set -euo pipefail
file="${1:?用法：./decrypt.sh <下載的 .dump.age>}"
out=~/teachbox100-backups/$(basename "$file" .age)
umask 077
mkdir -p ~/teachbox100-backups
[[ -e "$out" ]] && { echo "$out 已經有了，沒有動它"; exit 1; }
op document get "teachbox100 備份鑰匙" --vault "Uncle Huang" | age -d -i - -o "$out" "$file"
echo "解開了：$out"
echo "接著照 README「要還原時」第 3 步"
