import { setTheme, THEME_LIST, type ThemeKey, useTheme } from "@/components/home/theme";
import * as RadioGroup from "@radix-ui/react-radio-group";
import Image from "next/image";

/** 換場景的配色。預覽是支持專案頁那座島的一角（scripts/sponsor/shoot.mjs 拍的），六套構圖一樣，只有顏色不同 */
export function ThemePicker() {
  const theme = useTheme();
  return (
    <RadioGroup.Root aria-label="主題" value={theme ?? ""} onValueChange={(key) => setTheme(key as ThemeKey)} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {THEME_LIST.map(({ key, name }) => (
        <RadioGroup.Item
          key={key}
          value={key}
          className="group ring-ink/10 hover:ring-ink/30 data-[state=checked]:ring-ink focus-visible:outline-ring duration-hover bg-paper cursor-pointer overflow-hidden rounded-2xl text-left ring-1 outline-offset-4 transition-[box-shadow,transform] ease-out active:scale-[0.98] focus-visible:outline-2 data-[state=checked]:ring-2"
        >
          <span className="bg-sand relative block aspect-[4/3] overflow-hidden">
            {/* 2000×1875 的整張圖，只露出 x 745–1245、y 400–775 */}
            <Image src={`/images/sponsor/sponsor-${key}.webp`} alt="" width={2000} height={1875} sizes="(min-width: 640px) 960px, 180vw" className="absolute top-[-107%] left-[-149%] h-auto w-[400%] max-w-none" />
          </span>
          <span className="flex items-center justify-between px-4 py-3 text-base font-extrabold">
            {name}
            <span aria-hidden className="border-ink/25 group-data-[state=checked]:border-ink group-data-[state=checked]:border-[6px] size-5 rounded-full border-2" />
          </span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
