"use client";

import { UltimatePasswordGame } from "@/components/ultimate-password/UltimatePasswordGame";
import PasswordLite, { PasswordLiteCanvas } from "@/components/ultimate-password-lite/PasswordLite";

// 實驗：終極密碼改用自己的引擎（components/ultimate-password-lite/），跟 /ultimate-password 並排比較。不進目錄、不給搜尋引擎收
export default function Page() {
  return <UltimatePasswordGame Scene={PasswordLite} canvas={(started) => <PasswordLiteCanvas started={started} />} />;
}
