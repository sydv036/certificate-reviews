import { NextRequest, NextResponse } from "next/server";
import { isValidSlug, readContentHtml, readContentMeta } from "@/lib/content";
import { renderForbiddenHtml, renderRateLimitHtml } from "@/lib/messages";
import {
  buildSecurityHeaders,
  injectProtection,
  isBlockedDownloadRequest,
} from "@/lib/protect";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { transformHtml } from "@/lib/transform";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

export async function GET(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  const { slug } = await context.params;

  if (!isValidSlug(slug)) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: { "X-Robots-Tag": "noindex, nofollow" },
    });
  }

  const clientIp = getClientIp(request.headers);
  const rateLimit = checkRateLimit(clientIp);
  if (!rateLimit.allowed) {
    const retryAfter = Math.max(1, Math.ceil((rateLimit.resetAt - Date.now()) / 1000));
    return new NextResponse(renderRateLimitHtml(retryAfter), {
      status: 429,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Retry-After": String(retryAfter),
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }

  const blockCheck = isBlockedDownloadRequest(request.headers);
  if (blockCheck.blocked) {
    const uaShort = (request.headers.get("user-agent") ?? "").slice(0, 120);
    const fetchDest = request.headers.get("sec-fetch-dest") ?? "none";
    console.warn(
      `[content-guard] 403 slug=${slug} reason=${blockCheck.reason} sec-fetch-dest=${fetchDest} ua="${uaShort}"`
    );
    return new NextResponse(renderForbiddenHtml(), {
      status: 403,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }

  const [rawHtml, meta] = await Promise.all([
    readContentHtml(slug),
    readContentMeta(slug),
  ]);
  if (rawHtml === null) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }

  const removeHeader = meta.removeSiteHeader ?? true;
  const transformedHtml = transformHtml(rawHtml, {
    removeSiteHeader: removeHeader,
  });

  const timestamp = new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC";
  const protectedHtml = injectProtection(transformedHtml, {
    ip: clientIp,
    timestamp,
    removeSiteHeader: removeHeader,
  });

  const encoder = new TextEncoder();
  const bytes = encoder.encode(protectedHtml);
  const chunkSize = 64 * 1024;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (let offset = 0; offset < bytes.byteLength; offset += chunkSize) {
        controller.enqueue(bytes.subarray(offset, offset + chunkSize));
      }
      controller.close();
    },
  });

  return new NextResponse(stream, {
    status: 200,
    headers: buildSecurityHeaders(rateLimit.remaining, rateLimit.resetAt),
  });
}

export async function HEAD(_request: NextRequest, context: RouteContext): Promise<NextResponse> {
  const { slug } = await context.params;
  if (!isValidSlug(slug)) {
    return new NextResponse(null, {
      status: 404,
      headers: { "X-Robots-Tag": "noindex, nofollow" },
    });
  }

  const html = await readContentHtml(slug);
  if (html === null) {
    return new NextResponse(null, {
      status: 404,
      headers: { "X-Robots-Tag": "noindex, nofollow" },
    });
  }

  return new NextResponse(null, {
    status: 200,
    headers: buildSecurityHeaders(),
  });
}

export async function OPTIONS(): Promise<NextResponse> {
  return new NextResponse(null, {
    status: 204,
    headers: {
      Allow: "GET, HEAD, OPTIONS",
      "Cache-Control": "no-store",
    },
  });
}
