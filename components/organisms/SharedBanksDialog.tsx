"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/atoms/shadcn/dialog";
import dynamic from "next/dynamic";

/** 按了才載入，設定頁不用多背這一包 */
const PublicBankList = dynamic(() => import("@/components/banks/PublicBankList").then((m) => m.PublicBankList), { ssr: false });

/** 遊戲設定裡的公開題庫：找、預覽、打代碼都在這裡，加入就直接選用，不離開設定頁。open 時才掛載 */
export function SharedBanksDialog({ onUse, onClose }: { onUse: (id: string) => void; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex h-[min(1080px,94dvh)] w-[min(94vw,72rem)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:rounded-[1.5rem]">
        <DialogHeader className="px-5 pt-5 pb-4 text-left md:px-8">
          <DialogTitle className="text-h3">公開題庫</DialogTitle>
          <DialogDescription className="sr-only">找其他老師公開的題庫</DialogDescription>
        </DialogHeader>
        <PublicBankList
          onUse={(id) => {
            onUse(id);
            onClose();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
