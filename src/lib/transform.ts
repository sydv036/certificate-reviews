export interface TransformOptions {
  removeSiteHeader?: boolean;
}

const SHARED_HEADER_OPEN_RE = /<header\b[^>]*\bclass\s*=\s*["'][^"']*\bstitch-shared-header\b[^"']*["'][^>]*>/i;

/**
 * Removes the `<header class="stitch-shared-header ...">...</header>` block
 * from saved HTML without touching the exam header (`practice-session-header`).
 * Tracks nested `<header>` depth instead of using a greedy/lazy regex.
 */
export function removeSiteHeader(html: string): string {
  const openMatch = SHARED_HEADER_OPEN_RE.exec(html);
  if (!openMatch) {
    return html;
  }

  const startIndex = openMatch.index;
  const tagScanner = /<\/?header\b[^>]*>/gi;
  tagScanner.lastIndex = startIndex + openMatch[0].length;

  let depth = 1;
  let endIndex = -1;

  let match: RegExpExecArray | null;
  while ((match = tagScanner.exec(html)) !== null) {
    if (match[0].startsWith("</")) {
      depth -= 1;
      if (depth === 0) {
        endIndex = match.index + match[0].length;
        break;
      }
    } else {
      depth += 1;
    }
  }

  if (endIndex === -1) {
    return html;
  }

  return `${html.slice(0, startIndex)}${html.slice(endIndex)}`;
}

export function transformHtml(html: string, options: TransformOptions = {}): string {
  const shouldRemoveHeader = options.removeSiteHeader ?? true;
  if (!shouldRemoveHeader) {
    return html;
  }
  return removeSiteHeader(html);
}
