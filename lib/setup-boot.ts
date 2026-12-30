/**
 * 設定卡寫在 HTML 裡時，React 接手以前要處理的兩件事（目前只有大富翁用）：
 * 1. HTML 裡是預設的設定。老師在這台存過的不一樣，畫面出現以前先記在 <html data-setup-wait>，樣式照它把會變的地方蓋住
 *    （styles/globals.css）：play 是玩到一半、整張卡不出現；body 是題庫；summary 是底下那句總結；account 是登入鈕。
 * 2. 這時按的按鈕先記著，接手後照順序補按，不會白按。
 * 只用舊語法：這段原封不動寫進 HTML。
 */
export const setupBootScript = (store: string) => `(function () {
  var W = window, root = document.documentElement, wait = [], clicks = (W.__setupClicks = []);
  function read(key) { try { return JSON.parse(localStorage.getItem(key) || "{}").state || {}; } catch (e) { return {}; } }
  var mine = read(${JSON.stringify(store)}), rules = mine.draftSettings || {}, banks = read("question-banks").banks || [];
  if (mine.game) wait.push("play");
  if (banks.length || mine.bankId || rules.ordered) wait.push("body");
  if (wait.length || mine.draftSettings || read("question-speech").units) wait.push("summary");
  if (read("library-sync").user) wait.push("account");
  root.setAttribute("data-setup-wait", wait.join(" "));
  document.addEventListener("click", W.__setupClick = function (e) {
    var card = e.target.closest && e.target.closest("[data-setup-card]"), hit = card && e.target.closest("button, label");
    if (!card) return;
    e.preventDefault();
    e.stopPropagation();
    if (hit) clicks.push(hit);
  }, true);
})();`;

interface BootWindow extends Window {
  __setupClicks?: HTMLElement[];
  __setupClick?: (e: MouseEvent) => void;
}

/** React 接手、換成老師的設定之後叫：蓋住的露出來，補按剛才按的 */
export function setupReady() {
  const w = window as BootWindow;
  // 一直都在畫面上的，不要再滑進來一次；標在元素上，之後再打開的設定卡照樣有動畫
  if (w.__setupClicks) for (const el of document.querySelectorAll("[data-setup-card], [data-setup-body]")) el.setAttribute("data-still", "");
  document.documentElement.removeAttribute("data-setup-wait");
  if (w.__setupClick) document.removeEventListener("click", w.__setupClick, true);
  const clicks = w.__setupClicks ?? [];
  delete w.__setupClick;
  delete w.__setupClicks;
  for (const el of clicks) if (el.isConnected) el.click();
}
