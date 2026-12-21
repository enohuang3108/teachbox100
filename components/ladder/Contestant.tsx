"use client";

import { Ball } from "@/components/ladder/Ball";
import { colorOf } from "@/lib/ladder/colors";
import { AnimatePresence, motion } from "motion/react";

/** 輪到誰發射前的出場卡：暗場聚光燈、彈珠旋轉彈入、名字放大，跟大富翁換人的橫幅同一套 */
export function Contestant({ player, order, name }: { player: number | null; order: number; name: string }) {
  const glow = player === null ? "" : colorOf(player);
  return (
    <AnimatePresence>
      {player !== null && (
        <motion.div
          key="contestant-backdrop"
          className="pointer-events-none absolute inset-0 z-10 bg-ink/60"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        />
      )}
      {player !== null && (
        <motion.div
          key={player}
          role="status"
          aria-label={`第 ${order} 位：${name}`}
          data-testid="ladder-contestant"
          className="pointer-events-none absolute inset-x-0 top-[24%] z-10 flex flex-col items-center px-4"
          initial={{ y: -20, scale: 0.85, opacity: 0 }}
          animate={{ y: 0, scale: 1, opacity: 1 }}
          exit={{ y: 16, scale: 0.9, opacity: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 24 }}
        >
          <div className="relative flex items-center justify-center">
            <motion.span
              aria-hidden
              className="absolute size-80 rounded-full blur-sm"
              style={{ background: `radial-gradient(circle, ${glow}99 0%, ${glow}33 40%, ${glow}00 70%)` }}
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: [0.85, 1.08, 1], opacity: 1 }}
              transition={{ duration: 0.6, ease: "easeOut", delay: 0.04 }}
            />
            <motion.div
              className="relative"
              initial={{ scale: 0, rotate: -200 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 16, delay: 0.06 }}
            >
              <Ball player={player} className="size-32" />
            </motion.div>
          </div>
          <div className="mt-12 flex flex-col items-center gap-1 leading-tight" style={{ textShadow: "0 2px 12px rgba(0,0,0,0.55)" }}>
            <div className="text-sm font-bold tracking-[0.3em] text-paper/70">第 {order} 位出場</div>
            <div className="max-w-[80vw] truncate font-display text-5xl font-black tracking-[-0.02em] text-paper">{name}</div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
