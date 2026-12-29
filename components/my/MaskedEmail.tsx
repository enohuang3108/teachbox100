"use client";

import { SIDE_ACTION } from "@/components/my/SideRow";
import { maskEmail } from "@/lib/library/mask-email";
import { useState } from "react";

/** 投影時學生看得到，平常遮著；點一下看全部，再點一下遮回去 */
export function MaskedEmail({ email }: { email: string }) {
  const [shown, setShown] = useState(false);
  return (
    <button type="button" aria-pressed={shown} aria-label={shown ? "遮住信箱" : "顯示完整信箱"} onClick={() => setShown(!shown)} className={SIDE_ACTION}>
      <span className="truncate">{shown ? email : maskEmail(email)}</span>
    </button>
  );
}
