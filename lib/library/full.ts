import { MAX_BANKS, useQuestionLibrary } from "@/lib/questions/library";
import { toast } from "sonner";
import { reportFull } from "./space-report";

export const FULL = `題庫最多 ${MAX_BANKS} 份，先刪掉用不到的再新增`;

const NO_SPACE = "這台裝置的空間滿了，這份題庫沒有存。先到「我的教材」刪掉有照片的課程或用不到的題庫，已經存好的都還在";

/** 題庫存不進這台裝置：說明，也記一筆 */
export function noSpace() {
  toast.error(NO_SPACE, { duration: 8_000 });
  reportFull("bank");
}

/** 已經滿了就說明並回 true：打開編輯器之前先問，老師才不會寫完一整份才發現存不進去 */
export function bankFull() {
  const full = useQuestionLibrary.getState().banks.length >= MAX_BANKS;
  if (full) toast.error(FULL);
  return full;
}
