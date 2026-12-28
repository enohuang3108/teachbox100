import { MAX_BANKS, useQuestionLibrary } from "@/lib/questions/library";
import { toast } from "sonner";

export const FULL = `題庫最多 ${MAX_BANKS} 份，先刪掉用不到的再新增`;

/** 已經滿了就說明並回 true：打開編輯器之前先問，老師才不會寫完一整份才發現存不進去 */
export function bankFull() {
  const full = useQuestionLibrary.getState().banks.length >= MAX_BANKS;
  if (full) toast.error(FULL);
  return full;
}
