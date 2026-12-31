/**
 * Formats and tokenizes HTML embed snippets for readable multiline display and
 * VS Code-style syntax highlighting without altering runtime behavior.
 */

const SINGLE_SCRIPT_TAG = /^\s*<script\s+([^<>]+?)>\s*<\/script>\s*$/i;
const ATTR_TOKEN =
  /([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g;

export type HtmlTokenKind =
  | "punct"
  | "tag"
  | "attr"
  | "operator"
  | "string"
  | "comment"
  | "text";

export interface HtmlToken {
  kind: HtmlTokenKind;
  value: string;
}

/**
 * Splits a single-line external `<script>` tag's attributes onto separate lines
 * for readability. Returns the trimmed original snippet unchanged if it already
 * spans multiple lines, contains inline code, or cannot be cleanly parsed.
 */
export function formatEmbedSnippet(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes("\n")) return trimmed;

  const match = SINGLE_SCRIPT_TAG.exec(trimmed);
  if (!match) return trimmed;

  const attrSource = match[1].trim();
  const attrs: string[] = [];
  let cursor = 0;

  for (const token of attrSource.matchAll(ATTR_TOKEN)) {
    const start = token.index ?? 0;
    // Reject unexpected characters between attributes so we never corrupt HTML.
    if (attrSource.slice(cursor, start).trim() !== "") return trimmed;
    attrs.push(token[0]);
    cursor = start + token[0].length;
  }

  if (attrSource.slice(cursor).trim() !== "" || attrs.length < 2) {
    return trimmed;
  }

  return `<script\n${attrs.map((attr) => `  ${attr}`).join("\n")}\n></script>`;
}

/**
 * Lightweight, lossless HTML tokenizer for syntax highlighting. Concatenating
 * all token values always reproduces the exact input string.
 */
export function tokenizeHtmlSnippet(source: string): HtmlToken[] {
  const tokens: HtmlToken[] = [];
  const push = (kind: HtmlTokenKind, value: string) => {
    if (value) tokens.push({ kind, value });
  };

  let i = 0;
  while (i < source.length) {
    // HTML comment
    if (source.startsWith("<!--", i)) {
      const end = source.indexOf("-->", i + 4);
      const next = end === -1 ? source.length : end + 3;
      push("comment", source.slice(i, next));
      i = next;
      continue;
    }

    // Tag start (`<tag` or `</tag`)
    if (source[i] === "<") {
      const tagMatch = /^(<\/?)([a-zA-Z][\w:-]*)/.exec(source.slice(i));
      if (tagMatch) {
        push("punct", tagMatch[1]);
        push("tag", tagMatch[2]);
        i += tagMatch[0].length;

        // Parse attributes until closing `>` or `/>`
        while (i < source.length) {
          const wsMatch = /^\s+/.exec(source.slice(i));
          if (wsMatch) {
            push("text", wsMatch[0]);
            i += wsMatch[0].length;
            continue;
          }

          if (source.startsWith("/>", i)) {
            push("punct", "/>");
            i += 2;
            break;
          }

          if (source[i] === ">") {
            push("punct", ">");
            i += 1;
            break;
          }

          const attrMatch = /^([a-zA-Z_:][\w:.-]*)/.exec(source.slice(i));
          if (attrMatch) {
            push("attr", attrMatch[1]);
            i += attrMatch[1].length;

            const eqMatch = /^(\s*)(=)(\s*)/.exec(source.slice(i));
            if (eqMatch) {
              push("text", eqMatch[1]);
              push("operator", eqMatch[2]);
              push("text", eqMatch[3]);
              i += eqMatch[0].length;

              const valMatch = /^("[^"]*"|'[^']*'|[^\s"'=<>`]+)/.exec(
                source.slice(i),
              );
              if (valMatch) {
                push("string", valMatch[1]);
                i += valMatch[1].length;
              }
            }
            continue;
          }

          // Unexpected char inside tag: emit safely and advance.
          push("text", source[i]);
          i += 1;
        }
        continue;
      }
    }

    // Plain text up to the next `<`
    const nextTag = source.indexOf("<", i + 1);
    const next = nextTag === -1 ? source.length : nextTag;
    push("text", source.slice(i, next));
    i = next;
  }

  return tokens;
}

/** Returns the first valid http(s) origin from a list of configured origins. */
export function primaryWebsiteOrigin(origins: string[]): string | null {
  for (const entry of origins) {
    const value = entry.trim();
    if (!value) continue;
    try {
      const parsed = new URL(value);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed origin strings.
    }
  }
  return null;
}
