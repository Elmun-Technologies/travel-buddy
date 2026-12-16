// Browser-side checks for the installable web app. Inside Telegram (Mini App webview, the
// web.telegram.org iframe) we never register a service worker or show an install hint.

type TgWindow = Window & { TelegramWebviewProxy?: unknown; Telegram?: { WebApp?: { initData?: string } } };

export function inTelegram(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as TgWindow;
  if (w.Telegram?.WebApp?.initData || w.TelegramWebviewProxy) return true;
  if (/tgWebApp/i.test(window.location.hash + window.location.search)) return true;
  try {
    if (window.sessionStorage.getItem("__telegram__initParams")) return true; // set by telegram-web-app.js
  } catch {}
  try {
    if (window.self !== window.top) return true; // framed (web.telegram.org)
  } catch {
    return true;
  }
  return false;
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia?.("(display-mode: standalone)").matches === true;
}

export function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

const HINT_KEY = "tb_install_hint";

/** True if the install hint may show now (not shown in the last `days` days). */
export function hintAllowed(days: number, now = Date.now(), last = readHint()): boolean {
  return !last || now - last >= days * 86_400_000 || last > now;
}

function readHint(): number {
  try {
    return Number(window.localStorage.getItem(HINT_KEY)) || 0;
  } catch {
    return Date.now(); // storage blocked: do not nag on every page
  }
}

export function markHintShown(now = Date.now()) {
  try {
    window.localStorage.setItem(HINT_KEY, String(now));
  } catch {}
}
