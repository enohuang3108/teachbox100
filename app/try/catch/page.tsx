"use client";

import dynamic from "next/dynamic";

const CatchTry = dynamic(() => import("@/components/catch-try/CatchTry"), { ssr: false });

export default function Page() {
  return <CatchTry />;
}
