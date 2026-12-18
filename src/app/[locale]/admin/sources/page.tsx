import { getTranslations } from "next-intl/server";
import { Display, Panel } from "@/components/clay";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/guard";
import { SOURCE_WINDOWS, signupsBySource, type SourceWindow } from "@/modules/admin/sources";

// Marketing funnel by first-touch source (src_ig_<video>, src_seo_<page>…): which video or page
// brings people who sign up and finish their profile. Read-only; codes are allow-listed at sign-up.
export default async function AdminSources({ searchParams }: PageProps<"/[locale]/admin/sources">) {
  await requireAdmin();
  const raw = Number((await searchParams).days);
  const days: SourceWindow = SOURCE_WINDOWS.find((d) => d === raw) ?? 7;
  const [rows, t] = await Promise.all([signupsBySource(days), getTranslations("adminSources")]);
  const total = rows.reduce((a, r) => ({ s: a.s + r.signups, p: a.p + r.profiles }), { s: 0, p: 0 });
  const pct = (p: number, s: number) => (s ? `${Math.round((p / s) * 100)}%` : "—");
  const cell = "px-3 py-2.5 text-right tabular-nums";
  return (
    <>
      <Display className="text-[36px]">{t("title")}</Display>
      <div className="flex gap-1" role="group" aria-label={t("window")}>
        {SOURCE_WINDOWS.map((d) => (
          <Link
            key={d}
            href={`/admin/sources?days=${d}`}
            aria-current={d === days ? "page" : undefined}
            className={`flex min-h-11 items-center rounded-full px-4 text-[15px] ${d === days ? "bg-ink text-white" : "bg-card"}`}
          >
            {t("days", { n: d })}
          </Link>
        ))}
      </div>
      <Panel className="overflow-x-auto p-0 md:p-0">
        {rows.length === 0 ? (
          <p className="p-4 text-muted-foreground">{t("empty")}</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-muted-foreground">
              <tr className="border-b border-line">
                <th className="px-3 py-2.5 text-left font-medium">{t("source")}</th>
                <th className="px-3 py-2.5 text-left font-medium">{t("channel")}</th>
                <th className={`${cell} font-medium`}>{t("signups")}</th>
                <th className={`${cell} font-medium`}>{t("profiles")}</th>
                <th className={`${cell} font-medium`}>{t("rate")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.source} className="border-b border-line last:border-0">
                  <td className="px-3 py-2.5">
                    <code>{r.source}</code>
                  </td>
                  <td className="px-3 py-2.5">{t(`ch_${r.channel}`)}</td>
                  <td className={cell}>{r.signups}</td>
                  <td className={cell}>{r.profiles}</td>
                  <td className={cell}>{pct(r.profiles, r.signups)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-line font-semibold">
                <td className="px-3 py-2.5" colSpan={2}>
                  {t("total")}
                </td>
                <td className={cell}>{total.s}</td>
                <td className={cell}>{total.p}</td>
                <td className={cell}>{pct(total.p, total.s)}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </Panel>
      <Panel className="text-[15px] text-muted-foreground">{t("note")}</Panel>
    </>
  );
}
