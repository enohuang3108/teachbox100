"use client";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/atoms/shadcn/dialog";
import { HomeCatalog } from "@/components/home/HomeCatalog";
import { STAGE_COLORS } from "@/components/home/stage";

/** 「我的教材」裡的「找教具」：跟首頁最下面同一份目錄，不離開這一頁。open 時才掛載 */
export function FindToolsDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        // 先停在視窗本身，不要一打開就框住第一個標籤
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        style={{ backgroundColor: STAGE_COLORS[0] }}
        // 高度固定：換分類時視窗不會忽高忽低，分類鈕停在原位
        className="text-ink block h-[94dvh] w-[min(94vw,80rem)] max-w-none overflow-y-auto rounded-3xl p-5 outline-none md:px-8 md:py-6"
      >
        <DialogDescription className="sr-only">全部教具，選一個打開</DialogDescription>
        <HomeCatalog heading={<DialogTitle className="text-h2 whitespace-nowrap">找教具</DialogTitle>} />
      </DialogContent>
    </Dialog>
  );
}
