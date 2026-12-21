import { setTheme, THEME_LIST, type ThemeKey, useTheme } from "@/components/home/theme";
import { cn } from "@/lib/utils";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown } from "lucide-react";

const Swatch = ({ dots: [ground, accent] }: { dots: readonly [string, string] }) => (
  <span
    aria-hidden
    className="ring-ink/15 size-5 shrink-0 rounded-full ring-1"
    style={{ background: `linear-gradient(135deg, ${ground} 50%, ${accent} 50%)` }}
  />
);

/**
 * 還不知道是哪一套（server）時先留同樣寬的空位，按鈕列才不會跳。
 * 換首頁場景的配色。選了選單不關，可以一套一套比；modal={false} 場景才會繼續動。
 * 跑不動 3D、只剩靜態圖時換不了，home.css 會把它收掉
 */
export function ThemeSwitch({ className }: { className: string }) {
  const theme = useTheme();
  const now = THEME_LIST.find((t) => t.key === theme);
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label={now ? `場景配色：${now.name}` : "場景配色"}
        className={cn(className, "home-theme inline-flex items-center gap-1.5 px-2 md:px-3.5")}
      >
        <Swatch dots={now?.dots ?? ["transparent", "transparent"]} />
        <span className="hidden md:inline">{now?.name ?? <span className="opacity-0">春天</span>}</span>
        <ChevronDown className="hidden size-4 md:block" strokeWidth={3} aria-hidden />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="bg-paper text-ink ring-ink/10 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 z-(--z-modal) min-w-36 rounded-2xl p-1.5 shadow-lg ring-1 duration-150 motion-reduce:animate-none"
        >
          <Menu.RadioGroup value={theme ?? ""} onValueChange={(key) => setTheme(key as ThemeKey)}>
            {THEME_LIST.map(({ key, name, dots }) => (
              <Menu.RadioItem
                key={key}
                value={key}
                onSelect={(e) => e.preventDefault()}
                className="data-highlighted:bg-sand flex h-11 cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-base font-bold outline-none"
              >
                <Swatch dots={dots} />
                {name}
                <Menu.ItemIndicator className="ml-auto">
                  <Check className="size-4" strokeWidth={3} aria-hidden />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
