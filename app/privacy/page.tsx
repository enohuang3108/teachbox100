import { STAGE_COLORS } from "@/components/home/stage";
import { FeedbackButton } from "@/components/atoms/FeedbackButton";
import { UnitFont } from "@/components/templates/UnitFont";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "隱私權說明",
  description: "教學箱子存了哪些資料、怎麼刪除。",
  alternates: { canonical: "/privacy" },
};

const SECTIONS: { title: string; items: string[] }[] = [
  {
    title: "沒有登入",
    items: [
      "課程、題庫、名單和各個設定只存在你這台裝置的瀏覽器裡，不會自動傳出去。",
      "按「分享課程」時，那一份設定、題目與名單會加密存到我們的資料庫，一年後失效，中間不能自己關掉；想提早刪除，請寫給我們。拿到連結的人都看得到內容，有學生姓名時請留意傳給誰。",
    ],
  },
  {
    title: "用 Google 登入",
    items: [
      "Google 會給我們你的姓名、電子郵件和大頭貼，只用來認出這是你的帳號。我們看不到你的雲端硬碟、信箱和聯絡人。",
      "登入後，換一台裝置也能用同一份教材，所以這些會存進你的帳號：題庫、班級名單，和儲存成課程的內容（遊戲設定、隊名、放進去的照片），還有你選的主題與預設輔助設定。",
      "按「分享課程」時，會自動把那一份設定和名單存成你的一堂課，連結隨時可以停止分享。",
      "題庫、名單和課程會先加密再存。名單只有你登入後看得到，不會公開。",
      "題庫預設只有你自己看得到。改成「有連結的人」，拿到連結或代碼的人就能用；改成「公開」，所有人都能搜尋和使用，題庫名稱、年級、科目和作者名稱不加密。",
      "名單和照片可能認得出學生。要不要放真實姓名，請照學校的規定；填座號或暱稱，遊戲一樣能玩。",
      "資料存在美國的主機。我們不賣資料，也沒有廣告。",
    ],
  },
  {
    title: "使用統計與錯誤回報",
    items: [
      "我們會統計哪些頁面有人看、玩了哪個單元、用了多久，用來決定先改什麼。姓名、隊名和題目不會放進統計。",
      "網頁出錯時，錯誤內容會送到錯誤回報服務 Sentry。出錯前後的操作，和隨機抽到的一小部分使用過程，也會錄下來幫我們找原因；畫面上的文字和圖片會先遮掉。",
      "檢舉公開題庫時，題庫名稱、原因和你寫的說明會送到 Sentry，由我們看過再決定要不要下架，不會附上你是誰。原因選個資時，名稱和說明也不送。",
    ],
  },
  {
    title: "刪除",
    items: [
      "登出：清掉這台裝置上的教材和填過的內容，帳號裡的還在。",
      "刪除帳號：登入後，按右上角的頭像，打開「設定」，在「帳號」那一頁最下面。帳號、題庫、名單和課程會立刻刪除，救不回來；資料庫的備份最多留 30 天。",
      "你公開或分享過的題庫也會一起收回，之後沒有人能再加入。已經加入的人會留著最後一版，可以繼續上課，但不會再更新，上面還是你當時填的作者名字。",
      "登入後分享的課程，停止分享、刪除課程或刪除帳號，連結就馬上失效。沒登入時分享的不屬於任何帳號，要等一年到期；想提早刪除，請寫給我們。",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main className="text-ink min-h-svh" style={{ backgroundColor: STAGE_COLORS[0] }}>
      <UnitFont />
      <article className="mx-auto w-full max-w-3xl px-4 pt-6 pb-20 md:px-8 md:pt-28">
        <h1 className="text-hero">隱私權說明</h1>
        <p className="text-body text-ink-soft mt-4">不登入也能使用全部教材。這一頁說明我們存了什麼、怎麼刪除。</p>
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
          或有問題歡迎<FeedbackButton className="text-ink cursor-pointer font-bold underline underline-offset-4" label="寫給我們" />。最後更新：2026 年 12 月 30 日。
        </p>
      </article>
    </main>
  );
}
