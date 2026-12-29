import { useSpeechStore } from "@/lib/questions/speech";
import type { Assist } from "@/lib/library/assist";
import { useZhuyinPreferences } from "@/lib/zhuyin";

/** 單元自己沒改過輔助時用的預設，在設定頁改。登入後跟著帳號（lib/library/sync.ts） */
const current = (): Assist => {
  const { reading, speechRate } = useSpeechStore.getState();
  return { reading, speechRate, zhuyin: useZhuyinPreferences.getState().byDefault };
};

/** 老師在設定頁改過的才算；沒改過是 null，不送去帳號 */
export const chosenAssist = () => (useSpeechStore.getState().chosen ? current() : null);

export function setAssist(patch: Partial<Assist>) {
  const { zhuyin, ...speech } = { ...current(), ...patch };
  // 注音先寫：朗讀那邊寫完就會通知同步
  useZhuyinPreferences.setState({ byDefault: zhuyin });
  useSpeechStore.setState({ ...speech, chosen: true });
}

export const onAssistChange = (f: () => void) => useSpeechStore.subscribe(f);
