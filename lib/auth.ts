import "server-only";
import { subkey } from "@/lib/crypt";
import { db } from "@/lib/db";
import { betterAuth } from "better-auth";

const create = () =>
  betterAuth({
    appName: "TeachBox100",
    // 本機照打開的網址；Vercel 上固定，不信請求帶來的 Host
    baseURL: process.env.VERCEL ? process.env.NEXT_PUBLIC_SITE_URL : undefined,
    secret: subkey("auth").toString("base64"),
    database: db(),
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? "",
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        prompt: "select_account", // 學校電腦共用，每次都讓老師選自己的帳號
      },
    },
    // 登入到一半的狀態放 cookie：按登入不寫資料庫，被狂按也沒事
    account: { storeStateStrategy: "cookie" },
    // 只拿來認人，不會再去問 Google，權杖不留
    databaseHooks: {
      account: {
        create: { before: async (account) => ({ data: { ...account, accessToken: null, refreshToken: null, idToken: null } }) },
        update: { before: async (account) => ({ data: { ...account, accessToken: null, refreshToken: null, idToken: null } }) },
      },
    },
    advanced: { ipAddress: { disableIpTracking: true } },
    telemetry: { enabled: false },
  });

let instance: ReturnType<typeof create> | undefined;
/** 用到才建立：沒設金鑰時 build 與其他頁面照常 */
export const auth = () => (instance ??= create());
