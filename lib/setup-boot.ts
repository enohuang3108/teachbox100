/**
 * 設定卡寫在 HTML 裡時，React 接手以前要處理的兩件事（目前只有大富翁用）：
 * 1. HTML 裡是預設的設定。老師在這台存過的不一樣，畫面出現以前先記在 <html data-setup-wait>，樣式照它把會變的地方蓋住
 *    （styles/globals.css）：play 是玩到一半、整張卡不出現；body 是題庫；summary 是底下那句總結；account 是登入鈕。
 * 2. 這時按的先記著，接手後補按，不會白按；按到的那顆先轉圈（data-setup-pending，樣式也在 globals.css）。
 *    選擇（分頁、單選）每一組記最後選的；動作（開始、編輯、分享…）只留最後一個，不然一次跳出好幾個視窗；
 *    按了開始就不再收別的。設定卡與頂列都算；連結不用等程式，照常換頁。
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
  function drop(test) {
    for (var i = clicks.length - 1; i >= 0; i--) if (test(clicks[i])) {
      clicks[i].el.removeAttribute("data-setup-pending");
      clicks.splice(i, 1);
    }
  }
  document.addEventListener("click", W.__setupClick = function (e) {
    var area = e.target.closest && e.target.closest("[data-setup-card], header"), hit = area && e.target.closest("a[href], button, label");
    if (!area || (hit && hit.tagName === "A")) return;
    e.preventDefault();
    e.stopPropagation();
    // 點到選項的字也算點它的圓點，圈轉在圓點上
    if (hit && hit.tagName === "LABEL") hit = hit.querySelector("[role=radio]") || hit;
    if (!hit || hit.disabled || clicks.some(function (c) { return c.start; })) return;
    // 分頁或同一組選項：改選就只算最後選的
    var group = hit.closest("[data-setup-card] nav, [role=radiogroup]");
    if (group && group.tagName !== "NAV" && hit.getAttribute("role") !== "radio") group = null;
    drop(function (c) { return !c.group || c.group === group; });
    clicks.push({ el: hit, group: group, start: hit.hasAttribute("data-setup-start") });
    hit.setAttribute("data-setup-pending", "");
  }, true);
})();`;

interface BootWindow extends Window {
  __setupClicks?: { el: HTMLElement }[];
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
  for (const { el } of clicks) el.removeAttribute("data-setup-pending");
  for (const { el } of clicks) {
    if (!el.isConnected) continue;
    // Radix 的選單是按下去就開，不看 click
    if (el.getAttribute("aria-haspopup") === "menu") el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 0 }));
    else el.click();
  }
}
