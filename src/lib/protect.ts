import { getMobileResponsiveStyle } from "@/lib/mobile-css";

export interface ProtectionMeta {
  ip: string;
  timestamp: string;
  removeSiteHeader?: boolean;
}

export interface BlockCheckResult {
  blocked: boolean;
  reason: string | null;
}

const BLOCKED_UA_PATTERNS: readonly RegExp[] = [
  /\bcurl\b/i,
  /\bwget\b/i,
  /python-requests/i,
  /\bhttpie\b/i,
  /go-http-client/i,
  /libwww-perl/i,
  /\bscrapy\b/i,
  /\baiohttp\b/i,
];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isBlockedDownloadRequest(headers: Headers): BlockCheckResult {
  const userAgent = headers.get("user-agent") ?? "";
  for (const pattern of BLOCKED_UA_PATTERNS) {
    if (pattern.test(userAgent)) {
      return { blocked: true, reason: `blocked-ua:${pattern.source}` };
    }
  }

  const fetchDest = headers.get("sec-fetch-dest")?.trim().toLowerCase();
  if (fetchDest) {
    if (fetchDest === "document") {
      return { blocked: false, reason: null };
    }
    return { blocked: true, reason: `sec-fetch-dest:${fetchDest}` };
  }

  if (process.env.STRICT_FETCH_DEST === "true") {
    return { blocked: true, reason: "missing-sec-fetch-dest" };
  }

  return { blocked: false, reason: null };
}

export function buildSecurityHeaders(rateLimitRemaining?: number, rateLimitResetAt?: number): HeadersInit {
  const headers: Record<string, string> = {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store, no-cache, must-revalidate, private",
    Pragma: "no-cache",
    Expires: "0",
    "Content-Disposition": "inline",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "frame-ancestors 'none'",
  };

  if (typeof rateLimitRemaining === "number") {
    headers["X-RateLimit-Remaining"] = String(rateLimitRemaining);
  }
  if (typeof rateLimitResetAt === "number") {
    headers["X-RateLimit-Reset"] = String(Math.ceil(rateLimitResetAt / 1000));
  }

  return headers;
}

export function injectProtection(html: string, meta: ProtectionMeta): string {
  const safeWatermark = escapeHtml(`${meta.ip} · ${meta.timestamp}`);

  const protectionStyle = `<style data-content-guard="true">
  @media print {
    html, body { display: none !important; visibility: hidden !important; }
  }
  html, body {
    -webkit-user-select: none !important;
    user-select: none !important;
    -webkit-touch-callout: none !important;
  }
  input, textarea, select {
    -webkit-user-select: text !important;
    user-select: text !important;
  }
  #__cg_wm {
    position: fixed;
    inset: 0;
    z-index: 2147483647;
    pointer-events: none;
    overflow: hidden;
    opacity: 0.045;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: repeat(4, 1fr);
    align-items: center;
    justify-items: center;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 13px;
    color: #0f172a;
    transform: rotate(-24deg) scale(1.2);
  }
  @media (max-width: 639.98px) {
    #__cg_wm {
      grid-template-columns: repeat(2, 1fr);
      grid-template-rows: repeat(5, 1fr);
      font-size: 11px;
    }
  }
</style>`;

  const watermarkCells = Array.from({ length: 12 }, () => `<span>${safeWatermark}</span>`).join("");

  const protectionFooter = `<div id="__cg_wm" aria-hidden="true">${watermarkCells}</div>
<script data-content-guard="true">
(function () {
  "use strict";
  function stop(e) {
    e.preventDefault();
    e.stopPropagation();
    return false;
  }
  document.addEventListener("contextmenu", stop, true);
  document.addEventListener("dragstart", stop, true);
  document.addEventListener("copy", stop, true);
  document.addEventListener("cut", stop, true);
  document.addEventListener("keydown", function (e) {
    var key = (e.key || "").toLowerCase();
    var ctrlOrMeta = e.ctrlKey || e.metaKey;
    if (key === "f12") return stop(e);
    if (ctrlOrMeta && (key === "s" || key === "u" || key === "p" || key === "c")) return stop(e);
    if (ctrlOrMeta && e.shiftKey && (key === "i" || key === "j" || key === "c")) return stop(e);
  }, true);
  window.addEventListener("beforeprint", function () {
    document.body.style.visibility = "hidden";
  });
  window.addEventListener("afterprint", function () {
    document.body.style.visibility = "";
  });
})();
</script>`;

  const mobileStyle = getMobileResponsiveStyle(meta.removeSiteHeader ?? true);
  const headInjection = `${protectionStyle}\n${mobileStyle}`;

  let result = html;

  if (/<\/head>/i.test(result)) {
    result = result.replace(/<\/head>/i, `${headInjection}\n</head>`);
  } else {
    result = `${headInjection}\n${result}`;
  }

  if (/<\/body>/i.test(result)) {
    result = result.replace(/<\/body>/i, `${protectionFooter}\n</body>`);
  } else {
    result = `${result}\n${protectionFooter}`;
  }

  return result;
}
