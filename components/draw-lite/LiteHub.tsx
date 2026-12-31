"use client";

import { HubPage } from "@/components/draw/HubPage";
import { lite } from "./version";

/** app/draw/page.tsx 要匯出 metadata，只能是伺服器元件；元件不能從那邊當 props 傳，所以在這裡接 */
export const LiteHub = () => <HubPage {...lite("island")} />;
