"use client";

import { useEffect, useState } from "react";
import { Share, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { INSTALL_HINT_DAYS } from "@/lib/pwa";
import { hintAllowed, inTelegram, isIos, isStandalone, markHintShown } from "@/lib/pwa-client";

type InstallPrompt = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };

/**
 * "Install the app" hint on the regular web: Android/Chrome uses the browser's own install prompt,
 * iPhone/iPad gets a short how-to sheet. At most once a week, dismissible, never inside Telegram
 * and never when already installed.
 */
export function InstallHint() {
  const t = useTranslations("pwa");
  const [kind, setKind] = useState<"android" | "ios" | null>(null);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const allowed = () => !inTelegram() && !isStandalone() && hintAllowed(INSTALL_HINT_DAYS);
    const onPrompt = (e: Event) => {
      e.preventDefault(); // keep Chrome's mini-bar away; we show our own hint
      if (!allowed()) return;
      setPrompt(e as InstallPrompt);
      setKind("android");
      markHintShown();
    };
    const onInstalled = () => setKind(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    // iOS has no install event: offer the how-to after the page settled (Telegram check needs its script).
    if (isIos())
      timer = setTimeout(() => {
        if (!allowed()) return;
        setKind("ios");
        markHintShown();
      }, 4000);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!kind) return null;
  const close = () => {
    setKind(null);
    setSheet(false);
  };
  const install = async () => {
    if (kind === "ios") return setSheet(true);
    if (!prompt) return close();
    await prompt.prompt().catch(() => {});
    await prompt.userChoice.catch(() => null);
    close();
  };

  return (
    <>
      <div
        role="region"
        aria-label={t("hintLabel")}
        className="fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-[480px] items-center gap-3 rounded-card bg-card p-3 shadow-lg md:right-4 md:bottom-4 md:left-auto"
      >
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium">{t("hintTitle")}</p>
          <p className="text-sm text-muted-foreground">{t("hintText")}</p>
        </div>
        <button
          type="button"
          onClick={install}
          className="press inline-flex min-h-11 flex-none items-center rounded-full bg-ink px-4 text-[15px] font-medium text-white"
        >
          {kind === "ios" ? t("how") : t("install")}
        </button>
        <button
          type="button"
          onClick={close}
          aria-label={t("dismiss")}
          className="inline-flex size-11 flex-none items-center justify-center rounded-full text-muted-foreground"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      {sheet && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/40 md:items-center md:justify-center"
          onClick={close}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-sheet-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-panel bg-card p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:max-w-md md:rounded-panel"
          >
            <h2 id="install-sheet-title" className="font-display text-2xl">
              {t("iosTitle")}
            </h2>
            <ol className="mt-4 flex list-decimal flex-col gap-3 pl-5 text-[15px]">
              <li>
                {t("iosStep1")} <Share className="inline size-4 align-text-bottom" aria-hidden="true" />
              </li>
              <li>{t("iosStep2")}</li>
              <li>{t("iosStep3")}</li>
            </ol>
            <button
              type="button"
              onClick={close}
              className="press mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-ink px-4 text-[15px] font-medium text-white"
            >
              {t("gotIt")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
