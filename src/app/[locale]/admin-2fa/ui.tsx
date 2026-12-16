"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { clayInput, Panel } from "@/components/clay";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const btn = "press min-h-12 rounded-full bg-ink px-6 font-semibold text-white disabled:opacity-50";

async function post(body: unknown) {
  const r = await fetch("/api/admin/mfa", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  const data = ((await r?.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  return { ok: !!r?.ok, data, error: r ? (data.error as string | undefined) : "network" };
}

function useErr() {
  const t = useTranslations("trust");
  return (e: string | undefined) =>
    e === "invalid"
      ? t("mfaErrInvalid")
      : e === "rate_limited"
        ? t("mfaErrRate")
        : e === "stale_session"
          ? t("mfaStale")
          : e === "not_configured"
            ? t("mfaNotConfigured")
            : t("mfaErrGeneric");
}

/** The ten recovery codes, shown once. */
export function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const t = useTranslations("trust");
  const [saved, setSaved] = useState(false);
  return (
    <Panel className="flex flex-col gap-3">
      <span className="font-semibold">{t("mfaCodesTitle")}</span>
      <p className="text-sm">{t("mfaCodesText")}</p>
      <ul data-testid="recovery-codes" className="grid grid-cols-2 gap-2 font-mono text-[15px]">
        {codes.map((c) => (
          <li key={c} className="rounded-[12px] bg-background px-3 py-2">
            {c}
          </li>
        ))}
      </ul>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
        {t("mfaCodesSaved")}
      </label>
      <button type="button" disabled={!saved} onClick={onDone} className={btn}>
        {t("mfaContinue")}
      </button>
    </Panel>
  );
}

export function MfaEnrol() {
  const t = useTranslations("trust");
  const err = useErr();
  const router = useRouter();
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (codes) return <RecoveryCodes codes={codes} onDone={() => router.replace("/admin")} />;
  if (!setup)
    return (
      <Panel className="flex flex-col gap-3">
        <p className="text-[15px]">{t("mfaIntro")}</p>
        <button
          type="button"
          disabled={busy}
          className={btn}
          onClick={async () => {
            setBusy(true);
            const r = await post({ op: "enrol.start" });
            setBusy(false);
            if (r.ok) setSetup(r.data as { secret: string; uri: string });
            else setError(err(r.error));
          }}
        >
          {t("mfaStart")}
        </button>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </Panel>
    );
  return (
    <Panel className="flex flex-col gap-3">
      <ol className="flex list-decimal flex-col gap-2 pl-5 text-[15px]">
        <li>{t("mfaStep1")}</li>
        <li>
          {t("mfaStep2")}
          <code
            data-testid="totp-secret"
            className="mt-1 block rounded-[12px] bg-background p-3 font-mono text-[15px] break-all select-all"
          >
            {setup.secret.replace(/(.{4})/g, "$1 ").trim()}
          </code>
          <a href={setup.uri} className="mt-1 inline-flex min-h-11 items-center text-sm underline">
            {t("mfaOpenApp")}
          </a>
        </li>
        <li>{t("mfaStep3")}</li>
      </ol>
      <CodeForm
        label={t("mfaCode")}
        value={code}
        onChange={setCode}
        busy={busy}
        submit={t("mfaConfirm")}
        error={error}
        onSubmit={async () => {
          setBusy(true);
          const r = await post({ op: "enrol.confirm", code });
          setBusy(false);
          if (r.ok) setCodes(r.data.codes as string[]);
          else setError(err(r.error));
        }}
      />
    </Panel>
  );
}

export function MfaVerify({ left }: { left: number }) {
  const t = useTranslations("trust");
  const err = useErr();
  const router = useRouter();
  const [recovery, setRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Panel className="flex flex-col gap-3">
      <p className="text-[15px]">{recovery ? t("mfaRecoveryText", { n: left }) : t("mfaVerifyText")}</p>
      <CodeForm
        label={recovery ? t("mfaRecoveryCode") : t("mfaCode")}
        value={code}
        onChange={setCode}
        busy={busy}
        numeric={!recovery}
        submit={t("mfaConfirm")}
        error={error}
        onSubmit={async () => {
          setBusy(true);
          const r = await post({ op: recovery ? "recover" : "verify", code });
          setBusy(false);
          if (r.ok) router.replace("/admin");
          else setError(err(r.error));
        }}
      />
      <button
        type="button"
        className="min-h-11 self-start text-sm underline"
        onClick={() => {
          setRecovery(!recovery);
          setCode("");
          setError(null);
        }}
      >
        {recovery ? t("mfaUseApp") : t("mfaUseRecovery")}
      </button>
    </Panel>
  );
}

function CodeForm(p: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  busy: boolean;
  submit: string;
  error: string | null;
  numeric?: boolean;
}) {
  const numeric = p.numeric ?? true;
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        p.onSubmit();
      }}
    >
      <label className="flex flex-col gap-1 font-semibold">
        {p.label}
        <input
          value={p.value}
          onChange={(e) => p.onChange(e.target.value)}
          inputMode={numeric ? "numeric" : "text"}
          autoComplete="one-time-code"
          maxLength={numeric ? 6 : 20}
          className={cn(clayInput, "font-mono tracking-[.2em]")}
        />
      </label>
      <button disabled={p.busy || p.value.trim().length < 6} className={btn}>
        {p.submit}
      </button>
      {p.error && (
        <p role="alert" className="text-sm text-danger">
          {p.error}
        </p>
      )}
    </form>
  );
}
