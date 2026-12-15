import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Rubik } from "next/font/google";
import type { LandingPageData } from "@/types/landing";
import { SITE_URL } from "@/lib/config";
import { CITIES } from "@/lib/options";
import { LANDING_TAG } from "@/lib/landingCache";
import { LeadForm } from "./_components/LeadForm";
import { GalleryCarousel } from "./_components/GalleryCarousel";
import { CallButton } from "./_components/CallButton";
import { WhatsAppButton } from "./_components/WhatsAppButton";
import { WhatsAppIcon } from "./_components/WhatsAppIcon";
import { Icon } from "@/components/icons/Icon";

const rubik = Rubik({ subsets: ["latin", "hebrew"], display: "swap" });

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:3001";

// ── ISR ───────────────────────────────────────────────────────────────────────
// הדף נבנה פעם אחת ומוגש מה-Cache (מהיר, בלי לחכות לשרת ה-API בכל ביקור).
// עריכה/שינוי בפאנלים מרעננים אותו מיד (lib/landingCache); כרשת ביטחון — לכל היותר כל 5 דקות.
export const revalidate = 300;

// אף דף לא נבנה מראש ב-build — כל דף נבנה בביקור הראשון ונשמר ב-Cache
export function generateStaticParams() {
  return [];
}

// ── Color tokens ──────────────────────────────────────────────────────────────
const BG = "#1e2026";
const SURFACE = "#282a2e";
const SURF_LOW = "#23252a";
const ON_SURF = "#e2e2e7";
const ON_VAR = "#b4b5b5";
const CYAN = "#00f2ff";
const GOLD = "#ffdca1";
const GOLD_CTR = "#ffb800";
const ON_GOLD = "#271900";
const WA_GREEN = "#25D366";
const ON_WA = "#ffffff";

function toDisplay(raw: string): string {
  if (!raw) return "";

  // 1. מנקים הכל חוץ מספרות
  let digits = raw.replace(/\D/g, "");

  // 2. מספר אמריקאי מוצג במבנה ישראלי "רגיל"
  if ((digits.startsWith("1") && digits.length === 11) || raw.startsWith("+1")) {
    const cleanIsraelStyle = "0" + digits.slice(1);
    return `${cleanIsraelStyle.slice(0, 3)}-${cleanIsraelStyle.slice(3, 6)}-${cleanIsraelStyle.slice(6)}`;
  }

  // 3. מספר ישראלי בינלאומי → מתחיל ב-0
  if (digits.startsWith("972")) {
    digits = "0" + digits.slice(3);
  }

  // 4. נייד ישראלי (10 ספרות) -> 054-457-4700
  if (digits.length === 10) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }

  // 5. קווי ישראלי (9 ספרות) -> 072-333-445
  if (digits.length === 9) {
    if (digits.startsWith("07") || digits.startsWith("05")) {
      return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
    }
    return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`;
  }

  return raw;
}

function parseGalleryUrls(raw: string): string[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    if (Array.isArray(arr))
      return arr.map(item => (typeof item === "string" ? item : (item as { url?: string }).url ?? "")).filter(Boolean);
  } catch { }
  return raw.split(",").map(u => u.trim()).filter(Boolean);
}

/**
 * "מוסך פחחות ברחובות – מחזירים לרכב..." / "מוסך פחחות ברחובות, מחזירים לרכב..."
 * → ["מוסך פחחות ברחובות", "מחזירים לרכב..."]. מקף קודם לפסיק; בלי מפריד — הכותרת כולה.
 */
function splitTitle(title: string): [string, string] {
  const t = title.trim();
  const m = t.match(/^(.+?)\s+[–—-]\s+(.+)$/) ?? t.match(/^(.+?),\s*(.+)$/);
  return m ? [m[1].trim(), m[2].trim()] : [t, ""];
}

/**
 * תמונת שיתוף (OG) ביחס 1.91:1 (1200×630) — המידה שוואטסאפ/פייסבוק/גוגל מצפים לה.
 * Cloudinary ו-Unsplash חותכים בצד שלהם; מקור אחר — כמו שהוא.
 */
function ogImageUrl(src: string): string {
  try {
    const u = new URL(src);
    if (u.hostname === "res.cloudinary.com" && u.pathname.includes("/image/upload/")) {
      u.pathname = u.pathname.replace("/image/upload/", "/image/upload/c_fill,g_auto,w_1200,h_630,f_jpg,q_80/");
      return u.toString();
    }
    if (u.hostname === "images.unsplash.com") {
      u.searchParams.set("w", "1200");
      u.searchParams.set("h", "630");
      u.searchParams.set("fit", "crop");
      return u.toString();
    }
  } catch { /* כתובת לא תקינה — מחזירים כמו שהיא */ }
  return src;
}

const cityLabel = (slug: string) => CITIES.find(c => c.value === slug)?.label ?? slug;

/**
 * 404 מהשרת → null (דף לא קיים). כל תקלה אחרת נזרקת — כך ה-ISR ממשיך להגיש את הגרסה
 * האחרונה התקינה במקום לשמור 404 ב-Cache (למשל כששרת ה-API מתעורר / לא זמין לרגע).
 */
async function fetchLandingPage(profession: string, city: string): Promise<LandingPageData | null> {
  const res = await fetch(`${BACKEND_URL}/api/pages/${encodeURIComponent(profession)}/${encodeURIComponent(city)}`, {
    next: { revalidate, tags: [LANDING_TAG] },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`landing page fetch failed: ${res.status}`);
  const data = await res.json();
  // Backend returns firstName + lastName separately — combine into name
  if (data?.pro && !data.pro.name) {
    data.pro.name = `${data.pro.firstName ?? ""} ${data.pro.lastName ?? ""}`.trim();
  }
  return data;
}

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ profession: string; city: string }>;
}): Promise<Metadata> {
  const { profession, city } = await params;
  const data = await fetchLandingPage(profession, city);
  if (!data) return { title: "עמוד לא נמצא" };
  const canonicalUrl = `${SITE_URL}/${profession.toLowerCase()}/${city.toLowerCase()}`;
  const [shortTitle] = splitTitle(data.mainTitle);
  // תיאור מלא יותר לתוצאות החיפוש: היתרונות + קריאה לפעולה עם הטלפון (עד ~160 תווים)
  const description = clip(
    [data.subTitle?.trim(), `${shortTitle} – התקשרו עכשיו: ${toDisplay(data.twilioNumber)}`].filter(Boolean).join(". "),
    160
  );
  const shareImage = data.heroImage
    ? [{ url: ogImageUrl(data.heroImage), width: 1200, height: 630, alt: data.mainTitle }]
    : [];
  return {
    title: data.mainTitle,
    description,
    ...(data.isDraft && { robots: { index: false, follow: false } }),
    alternates: data.isDraft ? undefined : { canonical: canonicalUrl },
    openGraph: {
      type: "website",
      locale: "he_IL",
      siteName: shortTitle,
      title: data.mainTitle,
      description,
      url: data.isDraft ? undefined : canonicalUrl,
      images: shareImage,
    },
    twitter: {
      card: shareImage.length ? "summary_large_image" : "summary",
      title: data.mainTitle,
      description,
      images: shareImage,
    },
  };
}

export default async function LandingPage({
  params,
}: {
  params: Promise<{ profession: string; city: string }>;
}) {
  const { profession, city } = await params;
  const data = await fetchLandingPage(profession, city);
  if (!data) notFound();

  const gallery = parseGalleryUrls(data.galleryImages);
  const phoneIntl = data.twilioNumber;
  const phoneDisplay = toDisplay(data.twilioNumber);
  const [shortTitle, titleRest] = splitTitle(data.mainTitle);
  const cityName = cityLabel(data.city || city);
  const canonicalUrl = `${SITE_URL}/${profession.toLowerCase()}/${city.toLowerCase()}`;

  const callProps = {
    href: `tel:${phoneIntl}`,
    landingPageId: data.id,
    destinationPhone: data.twilioNumber,
    ariaLabel: `התקשר עכשיו: ${phoneDisplay}`,
  };
  const waProps = { phone: data.pro.phone, landingPageId: data.id, ariaLabel: "שלח הודעת WhatsApp" };

  const trustBadges = [
    { icon: "schedule", title: "זמינות מיידית", sub: "מענה מהיר לכל פנייה" },
    { icon: "verified", title: "מקצוענות מוכחת", sub: "ניסיון ואמינות מלאה" },
    { icon: "payments", title: "מחיר הוגן", sub: "ללא הפתעות, הכל שקוף" },
  ];

  const steps = [
    { icon: "call", title: "מתקשרים או משאירים פרטים", sub: "בטלפון, בוואטסאפ או בטופס הקצר — פחות מדקה." },
    { icon: "person", title: `${data.pro.name || "בעל המקצוע"} חוזר אליכם`, sub: "מדברים ישירות עם בעל המקצוע ומקבלים מענה ענייני." },
    { icon: "check_circle", title: "מתאמים ומתחילים", sub: `קובעים מועד שנוח לכם ומקבלים שירות מקצועי ב${cityName}.` },
  ];

  // נתונים מובנים לגוגל — עסק מקומי באזור השירות של הדף
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${canonicalUrl}#business`,
    name: shortTitle,
    description: data.subTitle || data.mainTitle,
    url: canonicalUrl,
    telephone: phoneDisplay,
    ...(data.heroImage && { image: data.heroImage }),
    address: { "@type": "PostalAddress", addressLocality: cityName, addressCountry: "IL" },
    areaServed: { "@type": "City", name: cityName },
    ...(data.pro.name && { founder: { "@type": "Person", name: data.pro.name } }),
  };

  return (
    <div className={rubik.className} style={{ background: BG, color: ON_SURF, minHeight: "100vh", direction: "rtl", overflowX: "hidden" }}>
      {!data.isDraft && (
        <script
          type="application/ld+json"
          // "<" מוחלף כדי שתוכן מה-DB לא יוכל לסגור את תגית ה-script
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      )}

      {/* ── Skip Navigation ───────────────────────────────────────────── */}
      <a href="#main-content" className="skip-link">דלג לתוכן הראשי</a>

      {/* ── Fixed Header ──────────────────────────────────────────────── */}
      <header style={{
        position: "fixed", top: 0, width: "100%", zIndex: 50, height: 64,
        background: "rgba(30,32,38,0.92)", backdropFilter: "blur(16px)",
        borderBottom: "1px solid rgba(255,255,255,0.07)",
        display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12,
        padding: "0 16px",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
          <Icon name="diamond" style={{ color: GOLD, fontSize: 24, flexShrink: 0, fontVariationSettings: "'FILL' 1" }} aria-hidden="true" />
          <span style={{ fontWeight: 800, fontSize: 17, letterSpacing: "-0.02em", color: GOLD, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{shortTitle}</span>
        </div>
        <nav aria-label="ניווט ראשי" style={{ flexShrink: 0 }}>
          <CallButton {...callProps} className="pulse-gold" style={{
            display: "flex", alignItems: "center", gap: 6,
            background: GOLD_CTR, color: ON_GOLD,
            padding: "8px 14px", borderRadius: 999,
            fontWeight: 800, fontSize: 14, textDecoration: "none",
            boxShadow: "0 4px 16px rgba(255,184,0,0.3)", whiteSpace: "nowrap",
          }}>
            <Icon name="call" style={{ fontSize: 16, fontVariationSettings: "'FILL' 1" }} aria-hidden="true" />
            <span className="lp-hide-mobile" dir="ltr">{phoneDisplay}</span>
            <span className="lp-only-mobile">התקשרו</span>
          </CallButton>
        </nav>
      </header>

      <main id="main-content" style={{ paddingTop: 64 }}>

        {/* ── Hero ──────────────────────────────────────────────────────── */}
        <section className="lp-hero" style={{ position: "relative", minHeight: "86vh", display: "flex", alignItems: "center", overflow: "hidden" }}>
          {data.heroImage && (
            <div style={{ position: "absolute", inset: 0, zIndex: 0 }}>
              <Image src={data.heroImage} alt="" fill className="object-cover" preload sizes="100vw" quality={60} style={{ opacity: 0.22, filter: "contrast(1.1)" }} />
            </div>
          )}
          <div aria-hidden="true" style={{ position: "absolute", top: "20%", right: -80, width: 400, height: 400, background: `${CYAN}18`, filter: "blur(120px)", borderRadius: "50%", zIndex: 0 }} />

          <div className="hero-grid" style={{ position: "relative", zIndex: 1, maxWidth: 1200, margin: "0 auto", padding: "72px 24px", width: "100%", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 48, alignItems: "center" }}>

            {/* טקסט + קריאה לפעולה */}
            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 16px", borderRadius: 999, border: `1px solid ${GOLD}33`, background: `${GOLD}0d`, width: "fit-content" }}>
                <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: "50%", background: GOLD, display: "inline-block", animation: "pulse 2s infinite" }} />
                <span style={{ fontSize: 14, fontWeight: 600, color: GOLD }}>{`זמינים עכשיו ב${cityName}`}</span>
              </div>

              <h1 style={{ fontSize: "clamp(30px, 5vw, 50px)", fontWeight: 800, lineHeight: 1.15, letterSpacing: "-0.02em", margin: 0 }}>
                <span style={{ background: `linear-gradient(135deg, ${GOLD}, ${GOLD_CTR}, ${GOLD})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
                  {shortTitle}
                </span>
                {titleRest && (
                  <span style={{ display: "block", fontSize: "0.55em", fontWeight: 700, lineHeight: 1.35, color: ON_SURF, marginTop: 10 }}>
                    {titleRest}
                  </span>
                )}
              </h1>

              {data.subTitle && (
                <p style={{ fontSize: 18, lineHeight: 1.7, color: ON_VAR, margin: 0, maxWidth: 520 }}>{data.subTitle}</p>
              )}

              <div className="hero-ctas" style={{ display: "flex", flexDirection: "column", gap: 12, width: "fit-content" }}>
                <CallButton {...callProps} className="pulse-gold" style={{
                  display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 12,
                  background: GOLD_CTR, color: ON_GOLD,
                  padding: "16px 28px", borderRadius: 18,
                  fontWeight: 800, fontSize: 20, textDecoration: "none",
                  boxShadow: `0 8px 32px ${GOLD_CTR}55`,
                }}>
                  <Icon name="call" style={{ fontSize: 24, fontVariationSettings: "'FILL' 1" }} aria-hidden="true" />
                  {/* במסך צר המספר עובר שלם לשורה שנייה — לא נשבר באמצע */}
                  <span style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: 8, lineHeight: 1.3 }}>
                    <span>התקשרו עכשיו</span>
                    <span dir="ltr" style={{ whiteSpace: "nowrap" }}>{phoneDisplay}</span>
                  </span>
                </CallButton>
                <WhatsAppButton {...waProps} style={{
                  display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 10,
                  background: WA_GREEN, color: ON_WA,
                  padding: "14px 28px", borderRadius: 18,
                  fontWeight: 700, fontSize: 17, textDecoration: "none",
                  boxShadow: `0 6px 24px ${WA_GREEN}44`,
                }}>
                  <WhatsAppIcon size={20} />
                  שלחו הודעה בוואטסאפ
                </WhatsAppButton>
              </div>
            </div>

            {/* טופס */}
            <div id="lead-form">
              <LeadForm profession={profession} city={city} proName={data.pro.name} />
            </div>
          </div>
        </section>

        {/* ── Trust Badges ──────────────────────────────────────────────── */}
        <section aria-label="יתרונות השירות" style={{ background: SURF_LOW, borderTop: "1px solid rgba(255,255,255,0.05)", borderBottom: "1px solid rgba(255,255,255,0.05)", padding: "36px 24px" }}>
          <ul className="trust-grid" style={{ maxWidth: 900, margin: "0 auto", padding: 0, listStyle: "none", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 32 }}>
            {trustBadges.map(badge => (
              <li key={badge.icon} style={{ display: "flex", alignItems: "center", gap: 16, justifyContent: "center" }}>
                <div className="cyber-glass cyber-glow" style={{ width: 48, height: 48, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }} aria-hidden="true">
                  <Icon name={badge.icon} style={{ color: CYAN, fontSize: 22 }} />
                </div>
                <div>
                  <p style={{ fontWeight: 700, fontSize: 16, color: ON_SURF, margin: 0 }}>{badge.title}</p>
                  <p style={{ fontSize: 13, color: ON_VAR, margin: 0, marginTop: 2 }}>{badge.sub}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* ── How it works ──────────────────────────────────────────────── */}
        <section aria-labelledby="how-title" style={{ maxWidth: 1000, margin: "0 auto", padding: "80px 24px 24px" }}>
          <h2 id="how-title" style={{ fontSize: "clamp(26px, 4vw, 34px)", fontWeight: 800, color: ON_SURF, margin: "0 0 32px", textAlign: "center" }}>
            איך זה עובד?
          </h2>
          <ol className="steps-grid" style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 20 }}>
            {steps.map((s, i) => (
              <li key={s.icon} className="cyber-glass" style={{ borderRadius: 20, padding: "24px 20px", display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span aria-hidden="true" style={{ width: 32, height: 32, borderRadius: "50%", background: `${GOLD_CTR}22`, color: GOLD, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15 }}>{i + 1}</span>
                  <Icon name={s.icon} style={{ color: CYAN, fontSize: 22 }} aria-hidden="true" />
                </div>
                <h3 style={{ fontSize: 18, fontWeight: 700, color: ON_SURF, margin: 0 }}>{s.title}</h3>
                <p style={{ fontSize: 15, lineHeight: 1.6, color: ON_VAR, margin: 0 }}>{s.sub}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ── About / Description ───────────────────────────────────────── */}
        <section aria-labelledby="about-title" style={{ maxWidth: 900, margin: "0 auto", padding: "64px 24px" }}>
          <div className="about-row" style={{ display: "flex", gap: 40, alignItems: "flex-start" }}>
            {data.profileImage && (
              <div style={{ flexShrink: 0 }}>
                <div className="cyber-glow" style={{ width: 120, height: 120, borderRadius: "50%", overflow: "hidden", position: "relative", margin: "0 auto" }}>
                  <Image src={data.profileImage} alt={data.pro.name} fill className="object-cover" sizes="120px" />
                </div>
                <p style={{ textAlign: "center", fontWeight: 700, fontSize: 15, color: ON_SURF, marginTop: 12 }}>{data.pro.name}</p>
                <p style={{ textAlign: "center", fontSize: 13, color: ON_VAR, marginTop: 2 }}>{cityName}</p>
              </div>
            )}
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
                <h2 id="about-title" style={{ fontSize: "clamp(26px, 4vw, 32px)", fontWeight: 800, color: ON_SURF, margin: 0 }}>{`אודות ${shortTitle}`}</h2>
                <div aria-hidden="true" style={{ flex: 1, minWidth: 24, height: 2, background: `linear-gradient(90deg, ${CYAN}, transparent)`, borderRadius: 2 }} />
              </div>
              <p style={{ fontSize: 17, lineHeight: 1.8, color: ON_VAR, margin: 0, whiteSpace: "pre-line" }}>{data.description}</p>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 28 }}>
                <CallButton {...callProps} style={{
                  display: "inline-flex", alignItems: "center", gap: 8,
                  padding: "12px 26px", borderRadius: 14,
                  border: `1px solid ${GOLD}44`, background: `${GOLD}0e`,
                  color: GOLD, fontWeight: 700, fontSize: 15, textDecoration: "none",
                }}>
                  <Icon name="call" style={{ fontSize: 18, fontVariationSettings: "'FILL' 1" }} aria-hidden="true" />
                  התקשרו עכשיו
                </CallButton>
                <WhatsAppButton {...waProps} style={{
                  display: "inline-flex", alignItems: "center", gap: 8,
                  padding: "12px 24px", borderRadius: 14,
                  border: `1px solid ${WA_GREEN}55`, background: `${WA_GREEN}15`,
                  color: WA_GREEN, fontWeight: 700, fontSize: 15, textDecoration: "none",
                }}>
                  <WhatsAppIcon size={16} />
                  WhatsApp
                </WhatsAppButton>
              </div>
            </div>
          </div>
        </section>

        {/* ── Gallery ───────────────────────────────────────────────────── */}
        {gallery.length > 0 && (
          <section aria-labelledby="gallery-title" style={{ background: SURF_LOW, padding: "80px 0" }}>
            <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px" }}>
              <div style={{ marginBottom: 56 }}>
                <h2 id="gallery-title" style={{ fontSize: "clamp(26px, 4vw, 36px)", fontWeight: 800, color: ON_SURF, margin: 0, marginBottom: 12 }}>גלריית עבודות</h2>
                <p style={{ fontSize: 16, color: ON_VAR, margin: 0 }}>{`עבודות של ${shortTitle}`}</p>
              </div>
              <GalleryCarousel images={gallery} altPrefix={shortTitle} />
            </div>
          </section>
        )}

        {/* ── Final CTA ─────────────────────────────────────────────────── */}
        <section aria-labelledby="cta-title" style={{ position: "relative", padding: "96px 24px", overflow: "hidden", textAlign: "center" }}>
          <div aria-hidden="true" style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: 700, height: 700, background: `${CYAN}07`, filter: "blur(140px)", borderRadius: "50%", pointerEvents: "none" }} />
          <div style={{ position: "relative", zIndex: 1, maxWidth: 700, margin: "0 auto", display: "flex", flexDirection: "column", alignItems: "center", gap: 36 }}>
            <h2 id="cta-title" style={{ fontSize: "clamp(28px, 5vw, 44px)", fontWeight: 800, lineHeight: 1.2, margin: 0 }}>
              אל תחכו לרגע האחרון.<br />
              <span style={{ color: GOLD }}>{shortTitle} – בידיים בטוחות.</span>
            </h2>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
              <CallButton {...callProps} className="pulse-gold" style={{
                display: "inline-flex", alignItems: "center", gap: 14,
                background: GOLD_CTR, color: ON_GOLD,
                padding: "18px 40px", borderRadius: 20,
                fontWeight: 800, fontSize: 21, textDecoration: "none",
                boxShadow: `0 8px 40px ${GOLD_CTR}55`,
              }}>
                <Icon name="call" style={{ fontSize: 26, fontVariationSettings: "'FILL' 1" }} aria-hidden="true" />
                <span dir="ltr">{phoneDisplay}</span>
              </CallButton>
              <WhatsAppButton {...waProps} style={{
                display: "inline-flex", alignItems: "center", gap: 10,
                background: WA_GREEN, color: ON_WA,
                padding: "18px 32px", borderRadius: 20,
                fontWeight: 800, fontSize: 19, textDecoration: "none",
                boxShadow: `0 8px 32px ${WA_GREEN}44`,
              }}>
                <WhatsAppIcon size={22} />
                WhatsApp
              </WhatsAppButton>
            </div>
            <ul className="cta-icons" style={{ display: "flex", gap: 48, color: ON_VAR, listStyle: "none", padding: 0, margin: 0 }}>
              {[["bolt", "פנייה מיידית"], ["security", "אחריות מלאה"], ["badge", "מורשה ומוסמך"]].map(([icon, label]) => (
                <li key={icon} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                  <Icon name={icon} style={{ color: CYAN, fontSize: 24 }} aria-hidden="true" />
                  <span style={{ fontSize: 13, fontWeight: 500 }}>{label}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      {/* ── Footer ──────────────────────────────────────────────────────── */}
      <footer style={{ background: "#15171c", borderTop: "1px solid rgba(255,255,255,0.05)", padding: "40px 24px" }}>
        <div style={{ maxWidth: 900, margin: "0 auto", display: "flex", flexDirection: "column", alignItems: "center", gap: 16, textAlign: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Icon name="diamond" style={{ color: GOLD, fontVariationSettings: "'FILL' 1", fontSize: 22 }} aria-hidden="true" />
            <span style={{ fontWeight: 800, fontSize: 18, color: GOLD }}>{shortTitle}</span>
          </div>
          <p style={{ fontSize: 15, color: ON_VAR, margin: 0 }}>
            {cityName} · <a href={`tel:${phoneIntl}`} dir="ltr" style={{ color: GOLD, textDecoration: "none", fontWeight: 700 }}>{phoneDisplay}</a>
          </p>
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 4 }}>
            <p style={{ fontSize: 12, color: "#8a8170", margin: 0 }}>© {new Date().getFullYear()} · {shortTitle}</p>
            <Link href="/privacy" prefetch={false} style={{ fontSize: 12, color: "#8a8170", textDecoration: "underline", textUnderlineOffset: 3 }}>מדיניות פרטיות</Link>
          </div>
        </div>
      </footer>

      {/* ── Sticky Mobile Call + WhatsApp Bar ─────────────────────────── */}
      <div className="lp-sticky" role="region" aria-label="פנייה מהירה" style={{ position: "fixed", bottom: 0, insetInline: 0, zIndex: 50, padding: "10px 12px calc(12px + env(safe-area-inset-bottom))", background: `${SURFACE}f2`, backdropFilter: "blur(16px)", borderTop: "1px solid rgba(255,255,255,0.07)", display: "flex", gap: 10, justifyContent: "center" }}>
        <CallButton {...callProps} className="pulse-gold" style={{
          display: "flex", alignItems: "center", gap: 8, justifyContent: "center",
          background: GOLD_CTR, color: ON_GOLD,
          flex: 1.4, maxWidth: 260, padding: "14px 0", borderRadius: 16,
          fontWeight: 800, fontSize: 17, textDecoration: "none",
          boxShadow: `0 4px 20px ${GOLD_CTR}55`,
        }}>
          <Icon name="call" style={{ fontSize: 20, fontVariationSettings: "'FILL' 1" }} aria-hidden="true" />
          התקשרו עכשיו
        </CallButton>
        <WhatsAppButton {...waProps} style={{
          display: "flex", alignItems: "center", gap: 8, justifyContent: "center",
          background: WA_GREEN, color: ON_WA,
          flex: 1, maxWidth: 180, padding: "14px 0", borderRadius: 16,
          fontWeight: 800, fontSize: 17, textDecoration: "none",
          boxShadow: `0 4px 20px ${WA_GREEN}44`,
        }}>
          <WhatsAppIcon size={18} />
          WhatsApp
        </WhatsAppButton>
      </div>
      {/* ריווח כדי שהפס הקבוע לא יסתיר את סוף הדף (מובייל בלבד) */}
      <div className="lp-sticky" aria-hidden="true" style={{ height: "calc(76px + env(safe-area-inset-bottom))" }} />

      <style>{`
        .lp-only-mobile { display: none; }
        @media (max-width: 768px) {
          .lp-hero { min-height: auto !important; }
          .hero-grid { grid-template-columns: 1fr !important; padding: 28px 16px 36px !important; gap: 28px !important; }
          .hero-ctas { width: 100% !important; }
          .trust-grid, .steps-grid { grid-template-columns: 1fr !important; gap: 16px !important; }
          .trust-grid li { justify-content: flex-start !important; }
          .about-row { flex-direction: column; align-items: stretch !important; gap: 24px !important; }
          .cta-icons { gap: 24px !important; }
          .lp-hide-mobile { display: none; }
          .lp-only-mobile { display: inline; }
        }
        @media (min-width: 769px) {
          .lp-sticky { display: none !important; }
        }
      `}</style>
    </div>
  );
}
