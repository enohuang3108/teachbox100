// 開場方塊的開關與收尾。方塊停進的字還是舊名 TeachBox100，要重開得先改成教學箱子。方塊本身在 islands/cube-intro.js（要 three，等用到才載）

/** 第一次造訪要不要播開場方塊。2026-12-19 先關掉（至少要等 1.44 秒才能操作），程式都留著，改回 true 就會播 */
export const CUBE_INTRO: boolean = false;

export const INTRO_STYLE_ID = "cube-intro-on";
/** 開場在播時藏起來、播完才淡入的字：標題、標語、右上角那排按鈕 */
export const HIDDEN = '.home-hero > *, [data-home="chrome"]';

/** 有在播（CubeIntro 的行內程式插了開關） */
export const introOn = () => Boolean(document.getElementById(INTRO_STYLE_ID));

/** 方塊停好之後：整片淡出，標題與按鈕從下面浮出來 */
export async function fadeIntro(intro: HTMLElement) {
  const text = [...document.querySelectorAll<HTMLElement>(HIDDEN)];
  intro.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 480, delay: 80, easing: "ease-out", fill: "forwards" });
  const back = text.map((el, i) =>
    el.animate(
      [
        { opacity: 0, visibility: "visible", transform: "translateY(12px)" },
        { opacity: 1, visibility: "visible", transform: "none" },
      ],
      { duration: 420, delay: 280 + i * 60, easing: "ease-out", fill: "forwards" },
    ),
  );
  await Promise.all(back.map((a) => a.finished));
}

/** 收掉開場：拿掉開關，元素回到 display: none，動畫一起清掉 */
export function closeIntro(intro: HTMLElement | null) {
  document.getElementById(INTRO_STYLE_ID)?.remove();
  intro?.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  intro?.querySelector("canvas")?.remove();
  document.querySelectorAll(HIDDEN).forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
}
