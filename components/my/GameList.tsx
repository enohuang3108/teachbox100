"use client";

import { pages } from "@/app/pages.config";
import { Button } from "@/components/atoms/shadcn/button";
import { Input } from "@/components/atoms/shadcn/input";
import { MyPage, Pill, toastRemoved } from "@/components/my/MyPage";
import { RenameGameDialog } from "@/components/organisms/SaveGameDialog";
import { ShareDialog } from "@/components/organisms/ShareDialog";
import { GAME_REF, MAX_GAMES, useGameLibrary, type Game } from "@/lib/games/library";
import { lostNotice, openGame } from "@/lib/games/setup";
import { noteRestored } from "@/lib/library/state";
import { useQuestionLibrary } from "@/lib/questions/library";
import { isShareUnit, sharePath, type ShareConfig } from "@/lib/share/units";
import { getUnitIllustrationSrc } from "@/lib/unit-illustration";
import { Pencil, Search, Share2, Trash2 } from "lucide-react";
import { Link } from "next-view-transitions";
import Image from "next/image";
import { useState } from "react";
import { toast } from "sonner";

const ICON = "text-muted-foreground hover:text-ink hover:bg-sand size-11 shrink-0 rounded-full transition-[background-color,color,transform] duration-hover active:scale-[0.97]";
/** 超過這個數才需要找 */
const SEARCH_FROM = 8;

export function GameList() {
  const { games, removeGame } = useGameLibrary();
  const banks = useQuestionLibrary((s) => s.banks);
  const [query, setQuery] = useState("");
  // 改名與分享放同一個 state：同時只會開一個視窗
  const [dialog, setDialog] = useState<{ rename: Game } | { share: ShareConfig } | null>(null);
  const word = games.length > SEARCH_FROM ? query.trim().toLowerCase() : "";
  const shown = games.flatMap((game) => {
    // 網站更新前的舊分頁可能還不認得新單元
    if (!isShareUnit(game.unit)) return [];
    const { title } = pages[game.unit];
    return `${game.title} ${title}`.toLowerCase().includes(word) ? [{ game, unit: game.unit, unitTitle: title }] : [];
  });

  const remove = (game: Game) => {
    removeGame(game.id);
    toastRemoved(game.title, () => useGameLibrary.setState((s) => ({ games: [noteRestored("game", game), ...s.games] })));
  };
  const share = async (game: Game) => {
    const opened = isShareUnit(game.unit) ? await openGame(game.unit, game, banks) : null;
    if (!opened) return void toast.error("這場遊戲讀不出來，沒辦法分享");
    if (opened.lost !== null) toast.warning(lostNotice(opened.lost), { duration: 8_000 });
    setDialog({ share: opened.config });
  };

  return (
    <>
      <MyPage
        description="存好的遊戲，點一下就打開。"
        count={games.length}
        max={MAX_GAMES}
        unit="場"
        empty={{ image: getUnitIllustrationSrc(pages.monopoly), title: "還沒有遊戲", text: ["挑一個教具，設定好之後", "按「存成我的遊戲」。"] }}
        actions={
          <Pill asChild>
            <Link href="/#games">
              <Search className="size-5" aria-hidden />
              找教具
            </Link>
          </Pill>
        }
      >
        {games.length > SEARCH_FROM && (
          <Input
            type="search"
            aria-label="找遊戲"
            placeholder="找遊戲"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="bg-paper ring-ink/15 mb-3 h-12 rounded-full border-0 px-5 text-base ring-1"
          />
        )}
        {shown.length === 0 && <p className="text-body text-ink-soft py-10 text-center">沒有符合「{query.trim()}」的遊戲。</p>}
        <ul className="space-y-2.5">
          {shown.map(({ game, unit, unitTitle }) => {
            const bank = banks.find((b) => b.id === game.bank?.id);
            return (
              <li key={game.id} className="bg-paper ring-ink/10 has-[a:hover]:ring-ink/30 duration-hover rounded-2xl ring-1 transition-shadow sm:flex sm:items-center sm:pr-2">
                <Link
                  href={`${sharePath(unit)}#${GAME_REF}${game.id}`}
                  prefetch={false}
                  aria-label={`打開${game.title}`}
                  className="focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-4 rounded-2xl py-3 pr-4 pl-3 outline-none focus-visible:ring-2 max-sm:pb-1 md:pl-4"
                >
                  <Image src={getUnitIllustrationSrc(pages[unit])} alt="" width={96} height={72} className="h-auto w-20 shrink-0 md:w-24" />
                  <span className="min-w-0">
                    <span className="text-h3 line-clamp-2">{game.title}</span>
                    <span className="text-caption text-ink-soft mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="text-ink font-bold">{unitTitle}</span>
                      {bank && <span className="line-clamp-1">題庫：{bank.title}</span>}
                      {game.bank && !bank && <span className="text-warning-ink">題庫不見了，會用內建題庫</span>}
                    </span>
                  </span>
                </Link>
                <span className="flex justify-end max-sm:px-2 max-sm:pb-1.5">
                  <Button variant="ghost" size="icon" className={ICON} aria-label={`改名${game.title}`} onClick={() => setDialog({ rename: game })}>
                    <Pencil className="size-5" aria-hidden />
                  </Button>
                  <Button variant="ghost" size="icon" className={ICON} aria-label={`分享${game.title}`} onClick={() => void share(game)}>
                    <Share2 className="size-5" aria-hidden />
                  </Button>
                  <Button variant="ghost" size="icon" className={ICON} aria-label={`刪除${game.title}`} onClick={() => remove(game)}>
                    <Trash2 className="size-5" aria-hidden />
                  </Button>
                </span>
              </li>
            );
          })}
        </ul>
      </MyPage>
      {dialog && "rename" in dialog && <RenameGameDialog game={dialog.rename} onClose={() => setDialog(null)} />}
      {dialog && "share" in dialog && <ShareDialog share={dialog.share} onClose={() => setDialog(null)} />}
    </>
  );
}
