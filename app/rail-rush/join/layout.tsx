import { plainMetadata } from "@/lib/seo";

// 學生端的臨時頁面，沒有獨立內容，不要進索引
export const metadata = plainMetadata({
  title: "加入全線通車",
  description: "用手機或平板加入老師的全線通車。",
  path: "/rail-rush/join",
  robots: { index: false, follow: false },
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
