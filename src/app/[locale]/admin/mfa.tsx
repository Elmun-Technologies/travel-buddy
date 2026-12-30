"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Panel } from "@/components/clay";
import { RecoveryCodes } from "../admin-2fa/ui";

/** Admin home: how many recovery codes are left, and a fresh set (the old ones stop working). */
export function NewRecoveryCodes({ left }: { left: number }) {
  const t = useTranslations("trust");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [armed, setArmed] = useState(false);
  if (codes) return <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />;
  return (
    <Panel
      tone={left <= 2 ? "signal" : "light"}
      className="flex flex-wrap items-center justify-between gap-2"
    >
      <span className="text-sm">{t("mfaOn", { n: left })}</span>
      <button
        type="button"
        className="min-h-10 rounded-full border border-input bg-card px-4 text-sm font-medium"
        onClick={async () => {
          if (!armed) return setArmed(true);
          const r = await fetch("/api/admin/mfa", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ op: "codes.new" }),
          }).catch(() => null);
          setArmed(false);
          if (r?.ok) setCodes(((await r.json()) as { codes: string[] }).codes);
        }}
      >
        {armed ? t("mfaNewCodesSure") : t("mfaNewCodes")}
      </button>
    </Panel>
  );
}
