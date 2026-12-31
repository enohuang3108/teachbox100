"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/atoms/shadcn/dialog";
import { RoomInvite } from "@/components/organisms/RoomInvite";
import { useRailRoom } from "@/lib/rail-rush/room";

/** 多人開始前：全班掃 QR 加入，老師看名單到齊了再按開始。開始後大螢幕不再出現房號 */
export function TeamLobby({ open, onClose, onStart }: { open: boolean; onClose: () => void; onStart: () => void }) {
  const { code, seal, relay, players, online } = useRailRoom();
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>用平板掃描加入</DialogTitle>
          <DialogDescription>全班都加入後按「開始遊戲」。晚到的人之後還能加入，房號在遊戲中的「設定」看得到。</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4 pb-2">
          {code ? (
            <RoomInvite what="全線通車" path="/rail-rush/join" code={code} seal={seal} relay={relay} players={players} />
          ) : (
            <p className="py-24 text-center text-ink-soft">正在開房間…</p>
          )}
          <Button size="lg" className="self-end" disabled={online === 0} onClick={onStart}>
            開始遊戲
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
