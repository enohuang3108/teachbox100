import { STAGE_COLORS } from "@/components/home/stage";
import { FeedbackButton } from "@/components/atoms/FeedbackButton";
import { UnitFont } from "@/components/templates/UnitFont";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "隱私權說明",
  description: "TeachBox100 存了哪些資料、放在哪裡、怎麼刪除。",
  alternates: { canonical: "/privacy" },
};

const SECTIONS: { title: string; items: string[] }[] = [
  {
    title: "沒有登入",
    items: [
      "我的課程、題庫、名單和各個設定只存在你這台裝置的瀏覽器裡，不會自動傳出去。",
      "按「分享設定」時，那一份設定、題目與名單會加密存到我們的資料庫，一年後過期。拿到連結的人都看得到內容，有學生姓名時請留意傳給誰。",
    ],
  },
  {
    title: "用 Google 登入",
    items: [
      "我們從 Google 拿到你的姓名、電子郵件和大頭貼網址，只用來認出這是你的帳號。不會讀你的雲端硬碟、信箱或聯絡人，也不保留能存取 Google 的權杖。",
      "你的題庫、名單與我的課程（單元、設定，和你填進去的名單、隊名、照片）會同步到帳號，存進資料庫之前先加密。裡面可能有學生姓名，請依學校規定決定要不要放；用座號或暱稱也可以。",
      "網站的管理者保有解密金鑰，技術上解得開；除了維持服務運作或法律要求，不會去看。",
    ],
  },
  {
    title: "共享題庫",
    items: [
      "登入時會先問你。答應之後，題庫預設放進共享題庫：其他人不用登入就搜尋得到、看得到題目，也能加入自己的清單。每份都能改成只有自己。",
      "題庫裡出現你名單上的學生姓名時不會自動放進去，原本共享中的也會先收回。比對不到的姓名還是可能漏掉，題目裡請不要放學生的資料。名單永遠不會公開。",
      "別人看到的作者是你自己填的名字，沒填就寫「一位老師」，不會顯示 Google 帳號的姓名和信箱。為了讓人搜尋，題庫的名稱、年級、科目和前 3 題不加密。",
      "改成只有自己之後，共享題庫和代碼就停用；已經加入的人會留著最後一版。內容有問題而被我們下架時，他們那份也會移除。",
      "每份共享題庫被玩過幾局只記總數，不記是誰。為了不重複計算，會把帳號或網路位址變成無法還原的代號，最多留一天。登入後另外記你自己每份用過幾次，只有你看得到。",
      "檢舉時會記下是哪個帳號，用來計算人數，不會告訴作者。我們處理檢舉時會看那份題庫的內容；只有自己看得到的題庫不會看。",
    ],
  },
  {
    title: "資料放在哪裡",
    items: [
      "網站放在 Vercel，資料庫在 Neon，主機都在美國東部。",
      "我們用 Umami 看哪些單元有人用，用 Sentry 收錯誤回報。分享代碼、題庫代碼與名單會先遮掉才送出。",
      "不賣資料，也沒有廣告。",
    ],
  },
  {
    title: "刪除",
    items: [
      "按右上角的頭像再按「登出」，會清掉這台裝置上的教材與各遊戲填過的內容，帳號裡的還在。",
      "同一個選單裡的「刪除帳號」：帳號、題庫、名單、我的課程、共享中的題庫、使用次數與你填的名字會立刻從資料庫刪除。被檢舉或下架的內容只留下無法還原的比對代號，不留題目和作者。資料庫的自動備份最多再留幾天。",
      "已經發出去的分享連結不跟帳號綁在一起，會照原本的期限過期；想提早刪除，請寫給我們。",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main className="text-ink min-h-svh" style={{ backgroundColor: STAGE_COLORS[0] }}>
      <UnitFont />
      <article className="mx-auto w-full max-w-3xl px-4 pt-6 pb-20 md:px-8 md:pt-28">
        <h1 className="text-hero">隱私權說明</h1>
        <p className="text-body text-ink-soft mt-4">不登入也能使用全部教材。這一頁說明我們存了什麼、放在哪裡、怎麼刪除。</p>
        {SECTIONS.map(({ title, items }) => (
          <section key={title} className="mt-10">
            <h2 className="text-h2">{title}</h2>
            <ul className="text-body-lg text-ink-soft mt-3 list-disc space-y-2 pl-5">
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
        <p className="text-body text-ink-soft mt-12">
          有問題、想刪除資料，<FeedbackButton className="text-ink cursor-pointer font-bold underline underline-offset-4" label="寫給我們" />。最後更新：2026 年 12 月 28 日。
        </p>
      </article>
    </main>
  );
}
