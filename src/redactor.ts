/**
 * Document Redactor - Meltwater Technical Exercise
 *
 * Part 1: Redact keywords/phrases from document text, replacing with XXXX
 * Part 2: Redact with an optional key to enable later unredaction
 */

const REDACTED_MARKER = "XXXX";
const ENCRYPTED_MARKER_PREFIX = "{{REDACTED:";
const ENCRYPTED_MARKER_SUFFIX = "}}";

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Parse a keywords/phrases string into an array of terms.
 *
 * Supports:
 *   - Space-separated words:    hello world
 *   - Comma-separated words:    hello, world
 *   - Single-quoted phrases:    'Boston Red Sox'
 *   - Double-quoted phrases:    "Boston Red Sox"
 *   - Mixed:                    Hello world "Boston Red Sox", 'Pepperoni Pizza', beer
 */
export function parseKeywords(input: string): string[] {
  const keywords: string[] = [];
  // Regex: match quoted phrases OR non-delimiter tokens
  const tokenRegex = /["']([^"']+)["']|([^,\s"']+)/g;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(input)) !== null) {
    const term = (match[1] ?? match[2]).trim();
    if (term.length > 0) {
      keywords.push(term);
    }
  }

  return keywords;
}

/**
 * Simple XOR cipher using a key string.
 * "Doesn't need to be truly cryptographic" per spec.
 */
function xorCipher(text: string, key: string): string {
  const keyBytes = Buffer.from(key, "utf8");
  const textBytes = Buffer.from(text, "utf8");
  const result = Buffer.alloc(textBytes.length);

  for (let i = 0; i < textBytes.length; i++) {
    result[i] = textBytes[i] ^ keyBytes[i % keyBytes.length];
  }

  return result.toString("base64");
}

/**
 * Decrypt a base64-encoded XOR-ciphered string.
 */
function xorDecipher(encoded: string, key: string): string {
  const keyBytes = Buffer.from(key, "utf8");
  const ciphered = Buffer.from(encoded, "base64");
  const result = Buffer.alloc(ciphered.length);

  for (let i = 0; i < ciphered.length; i++) {
    result[i] = ciphered[i] ^ keyBytes[i % keyBytes.length];
  }

  return result.toString("utf8");
}

/**
 * Part 1 & 2: Redact keywords/phrases from document text.
 *
 * @param keywords  - String of keywords/phrases to redact (space/comma separated, phrases in quotes)
 * @param text      - The document text to process
 * @param key       - Optional key for enabling unredaction (Part 2). If provided, uses encrypted markers instead of XXXX.
 * @returns         - Document text with keywords replaced by XXXX (or encrypted markers if key is given)
 */
export function redact(keywords: string, text: string, key?: string): string {
  const terms = parseKeywords(keywords);

  if (terms.length === 0) return text;

  // Sort by length descending so longer phrases are matched before substrings
  terms.sort((a, b) => b.length - a.length);

  let result = text;

  for (const term of terms) {
    const regex = new RegExp(escapeRegex(term), "gi");

    result = result.replace(regex, (match) => {
      if (key) {
        const encrypted = xorCipher(match, key);
        return `${ENCRYPTED_MARKER_PREFIX}${encrypted}${ENCRYPTED_MARKER_SUFFIX}`;
      }
      return REDACTED_MARKER;
    });
  }

  return result;
}

/**
 * Part 2: Unredact a previously redacted document using the original key.
 *
 * @param key          - The key used during redaction
 * @param redactedText - The redacted document text containing encrypted markers
 * @returns            - Original document text with redacted content restored
 */
export function unredact(key: string, redactedText: string): string {
  const markerRegex = new RegExp(
    `${escapeRegex(ENCRYPTED_MARKER_PREFIX)}([A-Za-z0-9+/=]+)${escapeRegex(ENCRYPTED_MARKER_SUFFIX)}`,
    "g"
  );

  return redactedText.replace(markerRegex, (_match, encoded: string) => {
    return xorDecipher(encoded, key);
  });
}
