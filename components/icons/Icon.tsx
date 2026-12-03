import type { CSSProperties, SVGProps } from "react";
import { ICON_PATHS, ICON_FILLED_PATHS } from "./iconData";

// ─── אייקונים (Material Symbols Outlined כ-SVG מוטמע) ─────────────────────────
// מחליף את פונט Material Symbols שנטען מ-Google Fonts: אין טעינה חיצונית ואין הבזק של שם האייקון כטקסט.
// ה-API תואם לשימוש הקודם, כדי שהמראה לא ישתנה:
//   • גודל — style.fontSize (ברירת מחדל 24px, כמו המחלקה הקודמת)
//   • צבע  — style.color / צבע הטקסט של ההורה (currentColor)
//   • מלא  — fill, או style.fontVariationSettings שמכיל 'FILL' 1
//   • className "pro-shimmer" — אנימציית הגרדיאנט נשמרת (באמצעות mask)

type IconProps = Omit<SVGProps<SVGSVGElement>, "name" | "fill" | "style"> & {
  name: string;
  fill?: boolean;
  style?: CSSProperties;
  /** טקסט tooltip במעבר עכבר (כמו title על ה-span הקודם) */
  title?: string;
};

const VIEWBOX = "0 -960 960 960";

export function Icon({ name, fill, style, className, title, ...rest }: IconProps) {
  const filled = fill ?? /'FILL'\s*1/.test(String(style?.fontVariationSettings ?? ""));
  const d = (filled && ICON_FILLED_PATHS[name]) || ICON_PATHS[name];
  if (!d) {
    if (process.env.NODE_ENV !== "production") console.warn(`[Icon] unknown icon "${name}"`);
    return null;
  }

  const base: CSSProperties = {
    fontSize: 24,
    width: "1em",
    height: "1em",
    display: "inline-block",
    flexShrink: 0,
    verticalAlign: "middle",
    ...style,
    fontVariationSettings: undefined,
  };

  // אנימציית gradient: צורת האייקון משמשת כמסכה על רקע מונפש
  const classes = (className ?? "").split(/\s+/).filter(Boolean);
  if (classes.includes("pro-shimmer")) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEWBOX}"><path d="${d}"/></svg>`;
    const mask = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") center / contain no-repeat`;
    const others = classes.filter((c) => c !== "pro-shimmer").concat("icon-shimmer").join(" ");
    return (
      <span
        aria-hidden={rest["aria-label"] ? undefined : true}
        role={rest["aria-label"] ? "img" : undefined}
        aria-label={rest["aria-label"]}
        className={others}
        title={title}
        style={{ ...base, WebkitMask: mask, mask }}
      />
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={VIEWBOX}
      fill="currentColor"
      focusable="false"
      aria-hidden={rest["aria-label"] ? undefined : true}
      role={rest["aria-label"] ? "img" : undefined}
      className={className}
      style={base}
      {...rest}
    >
      {title && <title>{title}</title>}
      <path d={d} />
    </svg>
  );
}
