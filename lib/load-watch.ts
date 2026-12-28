/**
 * 頁面沒載入完整的檢查。寫進 HTML 最前面，不靠任何打包出來的檔案：主程式抓不到時 Sentry 也沒啟動，只有這段還在。
 *
 * - 自己網站的 js、css 抓不到 → 記下是哪個檔、HTTP 狀態
 * - 頁面抓完、又過了 10 秒，程式還沒啟動 → 記一筆，並給老師「重新載入」
 *
 * 一次開頁最多送一筆，直接送到 Sentry（feature:page-load）。程式啟動後由 components/atoms/AppStarted.tsx 叫 __load.ok()。
 * 只用舊語法：學校的舊瀏覽器正是要抓的對象。
 */
export const START_WAIT_MS = 10_000;

export interface LoadWatch {
  started: boolean;
  /** 程式起來了：收掉提示 */
  ok: () => void;
}

const DSN = { key: "ff5cb4815d7638aa7ff62121d6e7c704", org: "4512135809073152", project: "4512135829913600" };

export const loadWatchScript = ({ release, environment }: { release: string; environment: string }) => `(function () {
  var W = window, D = document, failed = [], sent = false, card = null, due = false, began = Date.now();
  var L = (W.__load = { started: false, ok: function () { L.started = true; if (card) { card.remove(); card = null; } } });
  function hex() { for (var s = ""; s.length < 32; ) s += Math.floor(Math.random() * 16).toString(16); return s; }
  function send() {
    if (sent || navigator.onLine === false) return;
    sent = true;
    try {
      var id = hex(), test = location.hostname === "127.0.0.1", now = new Date();
      var event = {
        event_id: id, timestamp: now.getTime() / 1000, platform: "javascript", level: L.started ? "warning" : "error",
        release: ${JSON.stringify(release)} || undefined, environment: test ? "e2e" : ${JSON.stringify(environment)},
        message: L.started ? "Page file failed to load" : "Page did not start",
        fingerprint: ["page-load", L.started ? "file" : "start"],
        tags: { feature: "page-load", unit: location.pathname, started: String(L.started) },
        request: { url: location.origin + location.pathname, headers: { "User-Agent": navigator.userAgent } },
        extra: { failed: failed, waited: Date.now() - began, readyState: D.readyState, serviceWorker: !!(navigator.serviceWorker && navigator.serviceWorker.controller) }
      };
      var body = JSON.stringify({ event_id: id, sent_at: now.toISOString(), dsn: "https://${DSN.key}@o${DSN.org}.ingest.us.sentry.io/${DSN.project}" }) + "\\n" + JSON.stringify({ type: "event" }) + "\\n" + JSON.stringify(event);
      fetch(test ? "https://sentry.invalid/api/1/envelope/" : "/monitoring?o=${DSN.org}&p=${DSN.project}&r=us", { method: "POST", body: body, keepalive: true }).catch(function () {});
    } catch (e) {}
  }
  function show() {
    if (card || !D.body) return;
    card = D.createElement("div");
    card.setAttribute("role", "alert");
    card.setAttribute("style", "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;display:flex;align-items:center;gap:16px;width:max-content;max-width:calc(100vw - 32px);box-sizing:border-box;padding:16px 20px;border-radius:16px;border:1px solid #d9d2c5;background:#fdfcf8;color:#1b1a17;font:700 16px/1.5 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.18)");
    var text = D.createElement("span"), button = D.createElement("button");
    text.textContent = navigator.onLine === false ? "網路斷線，頁面沒有載入完整" : "頁面沒有載入完整";
    button.type = "button";
    button.textContent = "重新載入";
    button.setAttribute("style", "flex:none;min-height:44px;padding:0 20px;border:0;border-radius:999px;background:#f8b003;color:#1b1a17;font:inherit;cursor:pointer");
    button.onclick = function () { location.reload(); };
    card.appendChild(text); card.appendChild(button); D.body.appendChild(card);
  }
  function check() {
    if (!due || L.started || D.readyState !== "complete") return;
    send(); show();
  }
  W.addEventListener("error", function (e) {
    var el = e.target, url = el && (el.tagName === "SCRIPT" ? el.src : el.tagName === "LINK" && el.rel === "stylesheet" ? el.href : "");
    if (!url || url.indexOf(location.origin + "/") !== 0) return;
    var entry = W.performance && performance.getEntriesByName ? performance.getEntriesByName(url)[0] : null;
    if (failed.length < 10) failed.push({ file: url.slice(location.origin.length).split("?")[0], status: (entry && entry.responseStatus) || null });
    // 還沒啟動的等時間到一起送，才知道這個檔有沒有害頁面開不起來
    if (L.started) setTimeout(send, 1000);
    else setTimeout(function () { if (L.started) send(); }, ${START_WAIT_MS});
  }, true);
  setTimeout(function () { due = true; check(); }, ${START_WAIT_MS});
  // 網路慢、10 秒還沒抓完的：抓完再給它 3 秒
  W.addEventListener("load", function () { setTimeout(check, 3000); });
})();`;
