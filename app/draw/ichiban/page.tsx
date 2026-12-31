"use client";

import { lite } from "@/components/draw-lite/version";
import { IchibanPage } from "@/components/draw/IchibanPage";

export default function Page() {
  return <IchibanPage {...lite("ichiban")} />;
}
