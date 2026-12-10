"use client";

import { motion } from "motion/react";
import { Button } from "@/components/atoms/shadcn/button";

export function ActionConfirm({
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-(--z-modal) flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]">
      <motion.div
        initial={{ scale: 0.85, opacity: 0, y: 12 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 360, damping: 24 }}
        className="w-full max-w-sm space-y-5 rounded-[1.25rem] bg-card p-6 shadow-[0_18px_44px_-18px_rgb(2_13_21/0.28)] ring-1 ring-ink/[0.06]"
      >
        <div className="space-y-1.5 text-center">
          <p className="font-display text-lg font-extrabold text-ink">
            {title}
          </p>
          <p className="text-sm leading-[1.75] text-ink-soft">{body}</p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="destructive"
            className="h-auto flex-1 rounded-full py-2.5 text-base font-bold transition-transform duration-150 ease-out active:scale-[0.97]"
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
          <Button
            variant="outline"
            className="h-auto flex-1 rounded-full py-2.5 text-base transition-transform duration-150 ease-out active:scale-[0.97]"
            onClick={onCancel}
          >
            取消
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
