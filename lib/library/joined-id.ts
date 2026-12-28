import "server-only";
import { digest } from "@/lib/crypt";
import { JOINED } from "./bank-code";

/** 加入的題庫在別人裝置上的 id。算不出來就代表代碼不是我們給的 */
export const joinedId = (code: string) => JOINED + digest(`bank-code:${code}`).toString("hex").slice(0, 24);
