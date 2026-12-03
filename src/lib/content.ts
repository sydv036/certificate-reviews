import { open, readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

export interface ContentMeta {
  title?: string;
  removeSiteHeader?: boolean;
}

export interface ContentPage {
  slug: string;
  title: string;
  updatedAt: string;
  sizeBytes: number;
}

const CONTENT_ROOT = path.resolve(process.cwd(), "content");
const SLUG_REGEX = /^[a-z0-9-]+$/;
const TITLE_SCAN_BYTES = 8192;

export function isValidSlug(slug: string): boolean {
  return SLUG_REGEX.test(slug);
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&ndash;/gi, "–")
    .replace(/&mdash;/gi, "—")
    .replace(/&middot;/gi, "·")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .trim();
}

async function extractTitle(filePath: string, fallback: string): Promise<string> {
  const handle = await open(filePath, "r");
  try {
    const buffer = Buffer.alloc(TITLE_SCAN_BYTES);
    const { bytesRead } = await handle.read(buffer, 0, TITLE_SCAN_BYTES, 0);
    const headChunk = buffer.subarray(0, bytesRead).toString("utf8");
    const match = headChunk.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (match && match[1]) {
      const cleaned = decodeHtmlEntities(match[1].replace(/\s+/g, " "));
      if (cleaned.length > 0) {
        return cleaned;
      }
    }
    return fallback;
  } finally {
    await handle.close();
  }
}

async function resolveHtmlFileInDir(dirPath: string): Promise<string | null> {
  const indexPath = path.join(dirPath, "index.html");
  try {
    const info = await stat(indexPath);
    if (info.isFile()) {
      return indexPath;
    }
  } catch {
    // Fallback to the first .html file inside the folder
  }

  const entries = await readdir(dirPath, { withFileTypes: true });
  const htmlEntry = entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".html"))
    .sort((a, b) => a.name.localeCompare(b.name))[0];

  return htmlEntry ? path.join(dirPath, htmlEntry.name) : null;
}

function assertInsideContentRoot(targetPath: string): void {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(`${CONTENT_ROOT}${path.sep}`)) {
    throw new Error("Path traversal detected");
  }
}

async function readMetaInDir(dirPath: string): Promise<ContentMeta> {
  const metaPath = path.join(dirPath, "meta.json");
  assertInsideContentRoot(metaPath);

  try {
    const raw = await readFile(/*turbopackIgnore: true*/ metaPath, "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return {};
    }
    const record = parsed as Record<string, unknown>;
    const meta: ContentMeta = {};
    if (typeof record.title === "string" && record.title.trim().length > 0) {
      meta.title = record.title.trim();
    }
    if (typeof record.removeSiteHeader === "boolean") {
      meta.removeSiteHeader = record.removeSiteHeader;
    }
    return meta;
  } catch {
    return {};
  }
}

export async function readContentMeta(slug: string): Promise<ContentMeta> {
  if (!isValidSlug(slug)) {
    return {};
  }
  const dirPath = path.join(CONTENT_ROOT, slug);
  assertInsideContentRoot(dirPath);
  return readMetaInDir(dirPath);
}

export async function listContentPages(): Promise<ContentPage[]> {
  let entries;
  try {
    entries = await readdir(CONTENT_ROOT, { withFileTypes: true });
  } catch {
    return [];
  }

  const pages: ContentPage[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory() || !isValidSlug(entry.name)) {
      continue;
    }

    const dirPath = path.join(CONTENT_ROOT, entry.name);
    assertInsideContentRoot(dirPath);

    const htmlPath = await resolveHtmlFileInDir(dirPath);
    if (!htmlPath) {
      continue;
    }
    assertInsideContentRoot(htmlPath);

    const fileStat = await stat(/*turbopackIgnore: true*/ htmlPath);
    const meta = await readMetaInDir(dirPath);
    const title = meta.title ?? (await extractTitle(htmlPath, entry.name));

    pages.push({
      slug: entry.name,
      title,
      updatedAt: fileStat.mtime.toISOString(),
      sizeBytes: fileStat.size,
    });
  }

  return pages.sort((a, b) => a.slug.localeCompare(b.slug));
}

export async function readContentHtml(slug: string): Promise<string | null> {
  if (!isValidSlug(slug)) {
    return null;
  }

  const dirPath = path.join(CONTENT_ROOT, slug);
  assertInsideContentRoot(dirPath);

  let dirStat;
  try {
    dirStat = await stat(dirPath);
  } catch {
    return null;
  }

  if (!dirStat.isDirectory()) {
    return null;
  }

  const htmlPath = await resolveHtmlFileInDir(dirPath);
  if (!htmlPath) {
    return null;
  }
  assertInsideContentRoot(htmlPath);

  return readFile(/*turbopackIgnore: true*/ htmlPath, "utf8");
}
