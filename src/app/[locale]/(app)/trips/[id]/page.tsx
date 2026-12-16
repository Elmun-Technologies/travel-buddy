import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { z } from "zod";
import { Avatar } from "@/components/avatar";
import { CheckIcon, Display, Panel } from "@/components/clay";
import { JsonLd } from "@/components/json-ld";
import { PageLoading } from "@/components/page-loading";
import { MainAction } from "@/components/telegram-actions";
import { ReportLink } from "@/components/report-link";
import { JoinAction } from "@/components/trips/join-action";
import { ShareFriendCard, ShareIcon } from "@/components/trips/share";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { countryName, todayISO } from "@/lib/catalog";
import { APP_NAME } from "@/lib/config";
import { botUsername, formatBudget, formatTripDates } from "@/lib/format";
import { PhoneGate } from "@/components/phone-gate";
import { asLocale } from "@/lib/guard";
import { isSampleTrip } from "@/lib/sample";
import { countryPhoto } from "@/lib/photos";
import { touristTrip } from "@/lib/seo/jsonld";
import { localeAlternates, siteBase } from "@/lib/seo/metadata";
import { getSessionUser, type SessionUser } from "@/lib/session";
import { shareLinks } from "@/lib/trip-share";
import { cn } from "@/lib/utils";
import { joinDenied } from "@/modules/groups/rules";
import { getPrices, getVisaRule } from "@/modules/destinations/service";
import { getMyMembership, listMembers } from "@/modules/groups/service";
import { getJoinProfile, getPublicProfile } from "@/modules/profiles/service";
import { getOffer, bumpViews, myLeadFor } from "@/modules/agencies/service";
import { LeadForm } from "@/components/trips/lead-form";
import { Candidates } from "@/components/trips/candidates";
import { getDb } from "@/lib/db";
import { candidatesForTrip } from "@/modules/matching/jobs";
import { clubName } from "@/modules/clubs/service";
import { getTripView } from "@/modules/trips/service";
import { closeTripAction, decideAction, leaveAction } from "../../actions";

type Trip = NonNullable<Awaited<ReturnType<typeof getTripView>>>;
type Members = Awaited<ReturnType<typeof listMembers>>;

const label = "text-xs font-semibold tracking-[.06em] text-muted-foreground uppercase";
const tag =
  "inline-flex items-center rounded-full border border-input bg-card px-2.5 py-1 text-xs font-medium";
const avatarTones = ["bg-[#cfdae6]", "bg-[#e8dccb]", "bg-[#d6e6d3]", "bg-[#ead3e0]", "bg-[#d3e8e6]"];

export async function generateMetadata({ params }: PageProps<"/[locale]/trips/[id]">): Promise<Metadata> {
  await connection(); // APP_URL is a runtime value; the preview image URL must be absolute
  const { locale: l, id } = await params;
  const locale = asLocale(l);
  const ok = z.uuid().safeParse(id);
  const trip = ok.success ? await getTripView(ok.data, null) : null;
  if (!trip) return {};
  const base = process.env.APP_URL;
  const description = await tripDescription(trip, locale);
  // The picture comes from opengraph-image.tsx next to this page, so no images here.
  return {
    ...(base ? { metadataBase: new URL(base) } : {}),
    title: trip.title,
    description,
    alternates: localeAlternates(locale, `/trips/${trip.id}`),
    openGraph: {
      type: "website",
      siteName: APP_NAME,
      title: trip.title,
      description,
      url: `/${locale}/trips/${trip.id}`,
    },
    twitter: { card: "summary_large_image", title: trip.title, description },
  };
}

/** The organiser's own words (first ~160 characters), or "Group trip to X: dates." when empty. */
async function tripDescription(trip: Trip, locale: Locale) {
  const own = trip.description?.replace(/\s+/g, " ").trim();
  if (own) return own.length > 160 ? `${own.slice(0, 157).trimEnd()}…` : own;
  const t = await getTranslations({ locale, namespace: "pages.seo" });
  return t("tripDescription", {
    country: countryName(trip.destinationCountry, locale),
    dates: formatTripDates(trip, locale),
  });
}

export default function TripPage(props: PageProps<"/[locale]/trips/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <TripDetail {...props} />
    </Suspense>
  );
}

// App-TripDetail.png: photo, what & when, organizer, participants, plan, one main action.
async function TripDetail({ params }: PageProps<"/[locale]/trips/[id]">) {
  const { locale: l, id } = await params;
  const locale = asLocale(l);
  const user = await getSessionUser();
  const tripId = z.uuid().safeParse(id);
  const trip = tripId.success ? await getTripView(tripId.data, user?.id ?? null) : null;
  const [t, ts, tclub] = await Promise.all([
    getTranslations("trip"),
    getTranslations("styles"),
    getTranslations("clubsUi"),
  ]);
  if (!trip) return <p className="py-16 text-center text-muted-foreground">{t("notFound")}</p>;

  const club = trip.clubId ? await clubName(trip.clubId) : null;
  const days = Math.round((Date.parse(trip.endDate) - Date.parse(trip.startDate)) / 864e5) + 1;
  const [organizer, members, visa, prices] = await Promise.all([
    trip.ownerUserId ? getPublicProfile(user?.id ?? trip.ownerUserId, trip.ownerUserId) : null,
    user ? listMembers(user.id, trip.id) : null,
    getVisaRule(trip.destinationCountry),
    getPrices(trip.destinationCountry, days),
  ]);
  const budget = formatBudget(trip.budgetMin, trip.budgetMax, trip.currency);
  const left = trip.groupSizeMax ? Math.max(0, trip.groupSizeMax - trip.approvedCount) : null;
  const approved = members?.filter((m) => m.status === "approved") ?? null;
  const links = trip.publicCode
    ? { tripId: trip.id, title: trip.title, ...shareLinks(trip.publicCode, locale) }
    : null;

  // Structured data for real, public trips only (not staging samples or private links).
  const jsonLd =
    !isSampleTrip(trip.id) && trip.visibility === "public" && !trip.isTest
      ? touristTrip({
          base: siteBase(),
          path: `/${locale}/trips/${trip.id}`,
          name: trip.title,
          description: trip.description,
          countryName: countryName(trip.destinationCountry, locale),
          countryCode: trip.destinationCountry,
          city: trip.destinationCity,
          startDate: trip.datePrecision === "exact" ? trip.startDate : null,
          endDate: trip.datePrecision === "exact" ? trip.endDate : null,
          offer: trip.kind === "agency" ? await offerForJsonLd(trip.id) : null,
        })
      : null;

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-2">
      {jsonLd && <JsonLd data={jsonLd} />}
      <div className="relative h-[270px] overflow-hidden rounded-[22px] bg-[#b9c7d6]">
        {/* eslint-disable-next-line @next/next/no-img-element -- pre-compressed WebP */}
        <img
          src={countryPhoto(trip.destinationCountry, 1200, trip.destinationCity)}
          alt={countryName(trip.destinationCountry, locale)}
          className="size-full object-cover"
          fetchPriority="high"
        />
        {isSampleTrip(trip.id) && (
          <span className="absolute top-3 left-3 rounded-full bg-white px-2.5 py-1 text-xs font-semibold">
            {t("sample")}
          </span>
        )}
        {links && (
          <span className="absolute top-3 right-3">
            <ShareIcon {...links} />
          </span>
        )}
      </div>

      <Panel className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">
          <Link
            href={`/destinations/${trip.destinationCountry.toLowerCase()}`}
            className="underline-offset-4 hover:underline"
          >
            {countryName(trip.destinationCountry, locale)}
          </Link>
          {trip.destinationCity && ` · ${trip.destinationCity}`}
        </p>
        <Display className="text-[32px]">{trip.title}</Display>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {club && trip.clubId && (
            <Link
              href={`/clubs/${trip.clubId}`}
              className={cn(tag, "border-blue bg-blue-soft text-blue-ink")}
            >
              {tclub("byClub", { name: club })}
            </Link>
          )}
          {trip.womenOnly && (
            <span className={cn(tag, "border-ink bg-ink text-white")}>{t("womenOnlyBadge")}</span>
          )}
          {trip.travelStyles.map((s) => (
            <span key={s} className={tag}>
              {ts(s)}
            </span>
          ))}
          {(trip.ageMin || trip.ageMax) && (
            <span className={tag}>{t("ageRange", { min: trip.ageMin ?? 18, max: trip.ageMax ?? 99 })}</span>
          )}
          {trip.status !== "open" && <span className={tag}>{t(`status.${trip.status}`)}</span>}
        </div>
      </Panel>

      <div className="grid grid-cols-3 gap-2">
        <Stat
          label={t("statDates")}
          value={formatTripDates(trip, locale)}
          note={trip.dateFlexDays ? t("flex", { n: trip.dateFlexDays }) : null}
        />
        <Stat label={t("statBudget")} value={budget ?? t("noBudget")} />
        <Stat
          label={t("statSpots")}
          value={
            trip.groupSizeMax
              ? t("spotsTaken", { n: trip.approvedCount, max: trip.groupSizeMax })
              : String(trip.approvedCount)
          }
          tone={left != null && left <= 3 ? "signal" : undefined}
        />
      </div>

      {organizer && (
        <Panel className="flex flex-col gap-3">
          <span className={label}>{t("organizer")}</span>
          <div className="flex items-center gap-4">
            <Avatar
              userId={organizer.userId}
              name={organizer.displayName}
              version={organizer.avatar}
              className="size-16 text-xl"
            />
            <div className="min-w-0 flex-1">
              <div className="text-lg font-semibold">
                {organizer.displayName} · {organizer.age}
              </div>
              <div className="flex flex-wrap gap-x-2 text-sm text-muted-foreground">
                {organizer.verified.telegram && <Check>Telegram</Check>}
                {organizer.verified.phone && <Check>{t("phoneOk")}</Check>}
                {organizer.verified.id && <Check>{t("idOk")}</Check>}
                {organizer.reliability && (
                  <span>
                    {t("went", { went: organizer.reliability.went, total: organizer.reliability.total })}
                  </span>
                )}
              </div>
            </div>
            {user && (
              <Link
                href={`/u/${organizer.userId}`}
                className="min-h-11 py-3 text-sm font-medium underline underline-offset-4"
              >
                {t("profileLink")}
              </Link>
            )}
          </div>
        </Panel>
      )}

      {trip.kind !== "agency" && (
        <Panel className="flex flex-col gap-3">
          <div className="flex justify-between gap-3">
            <span className={label}>
              {t("membersLabel")}
              {trip.groupSizeMax
                ? ` · ${trip.approvedCount}/${trip.groupSizeMax}`
                : ` · ${trip.approvedCount}`}
            </span>
            {left != null && (
              <span className="text-sm text-muted-foreground">{t("spotsLeft", { n: left })}</span>
            )}
          </div>
          <Avatars names={approved?.map((m) => m.name) ?? null} count={trip.approvedCount} />
          {!approved && <p className="text-[13px] text-muted-foreground">{t("membersNote")}</p>}
        </Panel>
      )}

      {links && trip.status === "open" && <ShareFriendCard {...links} />}

      {(visa || prices[0]) && (
        <Panel className="flex flex-col">
          {visa && (
            <Link
              href={`/visa?c=${trip.destinationCountry}`}
              className="flex min-h-14 items-center justify-between gap-3 border-b border-line last:border-0"
            >
              <span className="flex flex-col">
                <span className={label}>{t("visaLabel")}</span>
                <span className="text-[15px]">
                  {t(`visa_${visa.status}` as "visa_visa_free")}
                  {visa.maxStayDays ? ` · ${t("visaUpTo", { n: visa.maxStayDays })}` : ""}
                </span>
              </span>
              <span aria-hidden="true">{"↗"}</span>
            </Link>
          )}
          {prices[0] && (
            <Link
              href={`/price/${trip.destinationCountry}?days=${days}`}
              className="flex min-h-14 items-center justify-between gap-3"
            >
              <span className="flex flex-col">
                <span className={label}>{t("priceLabel")}</span>
                <span className="text-[15px]">
                  {t("priceUsually", { price: `$${Math.round(prices[0].median / 100)}` })}
                </span>
              </span>
              <span aria-hidden="true">{"↗"}</span>
            </Link>
          )}
        </Panel>
      )}

      {trip.description && (
        <Panel className="flex flex-col gap-2">
          <span className={label}>{t("planLabel")}</span>
          <p className="whitespace-pre-line">{trip.description}</p>
        </Panel>
      )}

      {trip.kind !== "agency" && (
        <Panel tone="dark" className="flex flex-col gap-3">
          <span className="text-xs font-semibold tracking-[.06em] text-[#c9c9c9] uppercase">
            {t("rulesLabel")}
          </span>
          <p className="text-[15px] leading-relaxed">{t("rules")}</p>
          {user && !trip.isOwner && (
            <ReportLink targetType="trip" targetId={trip.id} className="text-signal" />
          )}
        </Panel>
      )}

      {trip.kind === "agency" ? (
        <AgencyTour trip={trip} user={user} />
      ) : (
        <JoinArea
          trip={trip}
          user={user}
          locale={locale}
          members={members}
          organizer={organizer?.displayName ?? null}
        />
      )}
    </div>
  );
}

function Stat({
  label: l,
  value,
  note,
  tone,
}: {
  label: string;
  value: string;
  note?: string | null;
  tone?: "signal";
}) {
  return (
    <div
      className={cn(
        "flex min-h-[96px] flex-col justify-between gap-2 rounded-[18px] p-3.5",
        tone ? "bg-signal" : "bg-card",
      )}
    >
      <span className="text-xs text-muted-foreground">{l}</span>
      <span className="font-display text-[19px] leading-tight">{value}</span>
      {note && <span className="text-[11px] text-muted-foreground">{note}</span>}
    </div>
  );
}

function Check({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1">
      <CheckIcon />
      {children}
    </span>
  );
}

/** Up to 5 member circles: initials for members (who may see each other), blank otherwise. */
function Avatars({ names, count }: { names: string[] | null; count: number }) {
  const shown = Math.min(count, 5);
  return (
    <div className="flex">
      {Array.from({ length: shown }, (_, i) => (
        <span
          key={i}
          className={cn(
            "-ml-2 flex size-11 items-center justify-center rounded-full border-2 border-card text-sm font-semibold first:ml-0",
            avatarTones[i % avatarTones.length],
          )}
        >
          {names?.[i]?.slice(0, 1) ?? ""}
        </span>
      ))}
      {count > shown && (
        <span className="-ml-2 flex size-11 items-center justify-center rounded-full border-2 border-card bg-background text-sm font-semibold">
          +{count - shown}
        </span>
      )}
    </div>
  );
}

/** Price and seats of a verified agency's tour, for TouristTrip offers (none otherwise). */
async function offerForJsonLd(tripId: string) {
  const row = await getOffer(tripId);
  if (!row || row.agencyStatus !== "verified") return null;
  return {
    priceMinor: row.offer.price,
    currency: row.offer.currency,
    seatsAvailable: row.offer.seatsAvailable,
    agencyName: row.agencyName,
  };
}

// A tour sold by a verified agency: price, what is included, the programme, and "send a request".
async function AgencyTour({ trip, user }: { trip: Trip; user: SessionUser | null }) {
  const t = await getTranslations("agency");
  const row = await getOffer(trip.id);
  if (!row) return null;
  const { offer } = row;
  const mine = user ? await myLeadFor(user.id, trip.id) : null;
  if (!mine || !user) void bumpViews(trip.id);
  const itinerary = offer.itinerary as { title: string; text: string }[];
  const price = `${trip.currency === "USD" ? "$" : ""}${Math.round(offer.price / 100)}${trip.currency === "USD" ? "" : ` ${trip.currency}`}`;
  return (
    <>
      <Panel className="flex flex-col gap-2">
        <span className={label}>{t("tour")}</span>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-display text-[28px]">{t("pricePer", { price })}</span>
          <span className="text-sm text-muted-foreground">
            {t("seats", { left: offer.seatsAvailable, total: offer.seatsTotal })}
          </span>
        </div>
        <span className="text-sm text-muted-foreground">
          {t("byAgency", { name: row.agencyName })}
          {row.website && (
            <>
              {" · "}
              <a href={row.website} target="_blank" rel="noreferrer noopener nofollow" className="underline">
                {new URL(row.website).hostname}
              </a>
            </>
          )}
        </span>
      </Panel>
      {(offer.includes.length > 0 || offer.excludes.length > 0) && (
        <Panel className="grid gap-4 sm:grid-cols-2">
          {offer.includes.length > 0 && (
            <div>
              <span className={label}>{t("includes")}</span>
              <ul className="mt-1 list-disc pl-5 text-[15px]">
                {offer.includes.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          )}
          {offer.excludes.length > 0 && (
            <div>
              <span className={label}>{t("excludes")}</span>
              <ul className="mt-1 list-disc pl-5 text-[15px]">
                {offer.excludes.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      )}
      {itinerary.length > 0 && (
        <Panel className="flex flex-col gap-2">
          <span className={label}>{t("itinerary")}</span>
          {itinerary.map((d, i) => (
            <div key={i} className="flex gap-3 border-t border-line pt-2 first:border-t-0 first:pt-0">
              <span className="font-display text-xl text-muted-foreground">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div>
                <div className="font-semibold">{d.title}</div>
                {d.text && <p className="text-sm text-muted-foreground">{d.text}</p>}
              </div>
            </div>
          ))}
        </Panel>
      )}
      {offer.refundPolicy && (
        <Panel className="flex flex-col gap-1">
          <span className={label}>{t("refund")}</span>
          <p className="text-[15px] whitespace-pre-line">{offer.refundPolicy}</p>
        </Panel>
      )}
      {!user ? (
        <MainAction label={t("loginToLead")} href="/login" />
      ) : mine && (mine.status === "new" || mine.status === "accepted" || mine.status === "booked") ? (
        <Panel tone="soft" className="flex flex-col gap-2">
          <p className="font-semibold">
            {mine.status === "new"
              ? t("leadSent")
              : mine.status === "accepted"
                ? t("leadAccepted")
                : t("leadBooked")}
          </p>
          {mine.conversationId && (
            <Link
              href={`/chats/${mine.conversationId}`}
              className="press inline-flex min-h-11 items-center self-start rounded-full bg-ink px-5 text-sm font-medium text-white"
            >
              {t("leadOpenChat")}
            </Link>
          )}
        </Panel>
      ) : trip.status === "open" && offer.seatsAvailable > 0 ? (
        <LeadForm tripId={trip.id} maxPeople={offer.seatsAvailable} />
      ) : (
        <Panel>{t("leadClosed")}</Panel>
      )}
      {user && <ReportLink targetType="trip" targetId={trip.id} className="px-2 text-muted-foreground" />}
    </>
  );
}

async function JoinArea({
  trip,
  user,
  locale,
  members,
  organizer,
}: {
  trip: Trip;
  user: SessionUser | null;
  locale: Locale;
  members: Members;
  organizer: string | null;
}) {
  const t = await getTranslations("trip");
  const te = await getTranslations("errors");
  const tr = await getTranslations("room");
  const tcr = await getTranslations("create");
  const trv = await getTranslations("reviews");
  const tal = await getTranslations("album");
  const ttg = await getTranslations("tgGroup");
  const hidden = (name: string, value: string) => <input type="hidden" name={name} value={value} />;
  const small = "min-h-11 self-start py-2.5 text-sm text-muted-foreground underline-offset-4 hover:underline";

  if (!user) return <MainAction label={t("loginToJoin")} href="/login" />;
  const [profile, membership] = await Promise.all([
    getJoinProfile(user.id),
    getMyMembership(user.id, trip.id),
  ]);
  if (!profile) return <MainAction label={t("profileToJoin")} href={`/welcome?next=/trips/${trip.id}`} />;

  if (trip.isOwner && trip.status === "completed")
    return (
      <>
        <MainAction label={trv("cta")} href={`/trips/${trip.id}/reviews`} />
        <Link
          href={`/trips/${trip.id}/album`}
          className="press flex min-h-[52px] items-center justify-center rounded-button bg-card font-semibold"
        >
          {tal("mine")}
        </Link>
      </>
    );

  if (trip.isOwner) {
    const requests = members?.filter((m) => m.status === "requested") ?? [];
    const fits = trip.status === "open" ? await candidatesForTrip(getDb(), user.id, trip.id) : [];
    return (
      <>
        <MainAction label={tr("enter")} href={`/trips/${trip.id}/room`} />
        {fits.length > 0 && (
          <Panel className="flex flex-col gap-3">
            <span className={label}>{t("fitsTitle")}</span>
            <p className="text-sm text-muted-foreground">{t("fitsHint")}</p>
            <Candidates tripId={trip.id} items={fits} />
          </Panel>
        )}
        <Panel className="flex flex-col gap-3">
          <span className={label}>{t("requests")}</span>
          {requests.length === 0 && <p className="text-sm text-muted-foreground">{t("noRequests")}</p>}
          {requests.map((r) => (
            <div
              key={r.userId}
              className="flex flex-col gap-2 border-t border-line pt-3 first:border-t-0 first:pt-0"
            >
              <Link href={`/u/${r.userId}`} className="font-semibold underline-offset-4 hover:underline">
                {r.name}
              </Link>
              {r.reliability && (
                <span className="text-sm text-muted-foreground">
                  {t("went", { went: r.reliability.went, total: r.reliability.total })}
                </span>
              )}
              {r.message && <p className="text-sm whitespace-pre-line text-muted-foreground">{r.message}</p>}
              <div className="flex gap-2">
                {(["approve", "reject"] as const).map((d) => (
                  <form key={d} action={decideAction}>
                    {hidden("locale", locale)}
                    {hidden("tripId", trip.id)}
                    {hidden("userId", r.userId)}
                    {hidden("decision", d)}
                    <button
                      className={cn(
                        "press min-h-11 rounded-full px-5 text-sm font-medium",
                        d === "approve" ? "bg-ink text-white" : "border border-input",
                      )}
                    >
                      {t(d)}
                    </button>
                  </form>
                ))}
              </div>
            </div>
          ))}
          <Link href={`/trips/${trip.id}/telegram`} className={small}>
            {ttg("link")}
          </Link>
          {["open", "full", "closed"].includes(trip.status) && trip.startDate > todayISO() && (
            <Link href={`/trips/${trip.id}/edit`} className={small}>
              {tcr("editTitle")}
            </Link>
          )}
          {(trip.status === "open" || trip.status === "full") && (
            <form action={closeTripAction}>
              {hidden("locale", locale)}
              {hidden("tripId", trip.id)}
              <button className={small}>{t("closeTrip")}</button>
            </form>
          )}
        </Panel>
      </>
    );
  }

  const leaveForm = (text: string) => (
    <form action={leaveAction}>
      {hidden("locale", locale)}
      {hidden("tripId", trip.id)}
      <button className={small}>{text}</button>
    </form>
  );

  if (membership?.status === "approved" && trip.status === "completed")
    return (
      <>
        <Panel tone="soft" className="flex flex-col gap-2">
          <p className="text-lg font-semibold">{t("approved")}</p>
          <Link
            href={`/trips/${trip.id}/album`}
            className="min-h-11 py-2.5 text-sm font-medium underline underline-offset-4"
          >
            {tal("mine")}
          </Link>
        </Panel>
        <MainAction label={trv("cta")} href={`/trips/${trip.id}/reviews`} />
      </>
    );
  if (membership?.status === "approved")
    return (
      <>
        <Panel tone="soft" className="flex flex-col gap-1">
          <p className="text-lg font-semibold">{t("approved")}</p>
          <Link href={`/trips/${trip.id}/telegram`} className={small}>
            {ttg("link")}
          </Link>
          {leaveForm(t("leave"))}
        </Panel>
        <MainAction label={tr("enter")} href={`/trips/${trip.id}/room`} />
      </>
    );
  if (membership?.status === "requested")
    return (
      <Panel tone="soft" className="flex flex-col gap-1">
        <p className="font-semibold">{t("requested", { name: organizer ?? "" })}</p>
        {leaveForm(t("cancelRequest"))}
      </Panel>
    );

  // Mirror server rules to explain why joining isn't possible (the API re-checks).
  const denied = joinDenied(
    { ...trip, approvedCount: trip.approvedCount },
    {
      id: user.id,
      ...profile,
      phoneVerified: user.phoneVerified,
      memberStatus: membership?.status ?? null,
      blocked: false,
    },
    todayISO(),
  );
  if (denied === "phone_required") return <PhoneGate bot={botUsername()} />;
  if (denied)
    return (
      <Panel className="text-muted-foreground">
        <p>{te(denied)}</p>
      </Panel>
    );
  return <JoinAction tripId={trip.id} organizer={organizer} />;
}
