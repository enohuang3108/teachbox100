/** 木材（一截圓木）與石頭：跟場景裡的東西同一個樣子，標籤和「＋」格子共用 */
export function MaterialIcon({ kind, className }: { kind: "wood" | "stone"; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className} stroke="var(--ink)" strokeWidth={1.6} strokeLinejoin="round">
      {kind === "wood" ? (
        <>
          <path d="M7 6h11.5a3 5.5 0 0 1 0 12H7z" fill="#b57c4e" />
          <ellipse cx="7" cy="12" rx="4" ry="6" fill="#f0cf9c" />
          <ellipse cx="7" cy="12" rx="1.5" ry="2.4" fill="none" strokeWidth={1.2} />
        </>
      ) : (
        <>
          <path d="M3 18 5 9.5 11 5l7 2.5L21.5 14 20 18.5z" fill="#b9b1d4" />
          <path d="M5 9.5 11 5l7 2.5-5 4z" fill="#e2ddf2" />
        </>
      )}
    </svg>
  );
}
