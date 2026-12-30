"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { clayInput } from "@/components/clay";
import { useRouter } from "@/i18n/navigation";

/** Umrah licence: number, issuer, valid-until and a photo, sent for a manual check. */
export function LicenceForm({ today }: { today: string }) {
  const t = useTranslations("trust");
  const router = useRouter();
  const [v, setV] = useState({ number: "", issuer: t("licenceIssuerDefault"), validUntil: "" });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<"idle" | "sent" | "failed">("idle");
  const ok = v.number.trim().length >= 2 && v.issuer.trim().length >= 3 && v.validUntil >= today && !!file;
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!ok || !file) return;
        setBusy(true);
        const body = new FormData();
        body.set("number", v.number);
        body.set("issuer", v.issuer);
        body.set("validUntil", v.validUntil);
        body.set("file", file);
        const res = await fetch("/api/agency/licence", { method: "POST", body }).catch(() => null);
        setBusy(false);
        setState(res?.ok ? "sent" : "failed");
        if (res?.ok) router.refresh();
      }}
    >
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t("licenceNumber")}
        <input
          value={v.number}
          maxLength={40}
          onChange={(e) => setV({ ...v, number: e.target.value })}
          className={clayInput}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t("licenceIssuer")}
        <input
          value={v.issuer}
          maxLength={120}
          onChange={(e) => setV({ ...v, issuer: e.target.value })}
          className={clayInput}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t("licenceValidUntil")}
        <input
          type="date"
          min={today}
          value={v.validUntil}
          onChange={(e) => setV({ ...v, validUntil: e.target.value })}
          className={clayInput}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t("licencePhoto")}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="min-h-11 text-sm font-normal"
        />
      </label>
      <button
        disabled={!ok || busy}
        className="press min-h-11 self-start rounded-full bg-ink px-5 text-sm font-medium text-white disabled:opacity-50"
      >
        {busy ? t("licenceSending") : t("licenceSend")}
      </button>
      {state === "sent" && <p className="text-sm">{t("licenceSent")}</p>}
      {state === "failed" && (
        <p role="alert" className="text-sm text-danger">
          {t("licenceFailed")}
        </p>
      )}
    </form>
  );
}
