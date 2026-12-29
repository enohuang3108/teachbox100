import { setTheme, THEME_LIST, type ThemeKey, useTheme } from "@/components/home/theme";
import * as Menu from "@radix-ui/react-dropdown-menu";

/**
 * 換場景的配色，放在頭像選單裡。選了選單不關，可以一套一套比。
 * 首頁跑不動 3D、只剩靜態圖時換不了，home.css 會把它收掉
 */
export function ThemePicker() {
  const theme = useTheme();
  return (
    <div className="home-theme">
      <Menu.Separator className="bg-ink/10 mx-3 my-1.5 h-px" />
      <Menu.Label className="text-ink-soft px-3 pt-1 pb-1.5 text-sm font-bold">場景配色</Menu.Label>
      <Menu.RadioGroup aria-label="場景配色" value={theme ?? ""} onValueChange={(key) => setTheme(key as ThemeKey)} className="grid grid-cols-3 gap-1 px-1 pb-1">
        {THEME_LIST.map(({ key, name, dots: [ground, accent] }) => (
          <Menu.RadioItem
            key={key}
            value={key}
            onSelect={(e) => e.preventDefault()}
            className="data-highlighted:bg-sand data-[state=checked]:ring-ink flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl text-base font-bold outline-none data-[state=checked]:ring-2 data-[state=checked]:ring-inset"
          >
            <span aria-hidden className="ring-ink/15 size-5 shrink-0 rounded-full ring-1" style={{ background: `linear-gradient(135deg, ${ground} 50%, ${accent} 50%)` }} />
            {name}
          </Menu.RadioItem>
        ))}
      </Menu.RadioGroup>
    </div>
  );
}
