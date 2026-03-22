# CIA Document Redactor — Meltwater Technical Exercise

A TypeScript solution for redacting classified document text and optionally enabling unredaction via a key.

## Setup

```bash
npm install
npm run build
```

## Usage

### Part 1 — Redact (replace keywords with XXXX)

```bash
ts-node src/index.ts redact '<keywords>' '<document text>'
```

**Example:**
```bash
ts-node src/index.ts redact 'Hello world "Boston Red Sox"' \
  'Hello there, the Boston Red Sox won the world series!'

# Output:
# XXXX there, the XXXX won the XXXX series!
```

### Part 2 — Redact with key (enables unredaction)

```bash
ts-node src/index.ts redact '<keywords>' '<document text>' <key>
```

Then unredact:
```bash
ts-node src/index.ts unredact <key> '<redacted text>'
```

**Example:**
```bash
REDACTED=$(ts-node src/index.ts redact 'secret agent' \
  'The secret agent completed the mission' mykey123)

echo "$REDACTED"
# The {{REDACTED:...}} {{REDACTED:...}} completed the mission

ts-node src/index.ts unredact mykey123 "$REDACTED"
# The secret agent completed the mission
```

### Keyword Format

Keywords and phrases are parsed from a single string:

| Format | Example |
|--------|---------|
| Space-separated | `Hello world beer` |
| Comma-separated | `Hello, world, beer` |
| Double-quoted phrase | `"Boston Red Sox"` |
| Single-quoted phrase | `'Pepperoni Pizza'` |
| Mixed | `Hello world "Boston Red Sox", 'Pepperoni Pizza', beer` |

Matching is **case-insensitive** and preserves the original casing in unredacted output.
Longer phrases are matched before shorter substrings to avoid partial matches.

## Run Tests

```bash
npm test
```

Expected output:
```
=== parseKeywords ===
  ✓ parses space-separated words
  ✓ parses comma-separated words
  ...

=== Part 1: redact() without key ===
  ✓ replaces keyword with XXXX
  ...

=== Part 2: redact() with key + unredact() ===
  ✓ redact with key uses encrypted markers (not XXXX)
  ✓ unredact restores original text
  ...

  Passed: 16
  Failed: 0
```

## API

```typescript
import { parseKeywords, redact, unredact } from './src/redactor';

// Part 1 — basic redaction
const result = redact('Hello "Boston Red Sox"', 'Hello from the Boston Red Sox!');
// => 'XXXX from the XXXX!'

// Part 2 — redact with key
const redacted = redact('Hello "Boston Red Sox"', 'Hello from the Boston Red Sox!', 'mykey');
// => '{{REDACTED:...}} from the {{REDACTED:...}}!'

const original = unredact('mykey', redacted);
// => 'Hello from the Boston Red Sox!'
```

## Part 3 — System Design

### How would you store the documents?

Use a relational database (PostgreSQL) with two tables:

```sql
-- Documents table
CREATE TABLE documents (
  id          UUID PRIMARY KEY,
  created_at  TIMESTAMP DEFAULT NOW(),
  redacted_text TEXT NOT NULL,   -- the redacted version stored publicly
  encryption_key_hash VARCHAR,   -- SHA-256 of the key (for auth, not decryption)
  metadata    JSONB              -- filename, author, classification level, etc.
);

-- Redacted terms index (inverted index for search)
CREATE TABLE document_keywords (
  document_id  UUID REFERENCES documents(id),
  keyword      TEXT NOT NULL,     -- the redacted term (stored separately, access-controlled)
  PRIMARY KEY (document_id, keyword)
);

CREATE INDEX idx_keywords ON document_keywords(keyword);
```

The `redacted_text` is safe to store without access controls (classified terms are encrypted).
The `document_keywords` table requires elevated access since it contains the redacted terms.

### How would you make it searchable?

- **Search by redacted keyword**: Query `document_keywords WHERE keyword ILIKE '%term%'` → return matching `document_ids`
- **Full-text search on redacted content**: PostgreSQL `tsvector`/`tsquery` on `redacted_text` for searching non-redacted portions
- For large scale: use **Elasticsearch** with separate indices for public content vs. classified keywords (with field-level security)

### How would you expose it to external consumers?

REST API (Node.js + Express/Fastify):

```
POST /documents/redact          - redact a document, store it, return id + key
GET  /documents/:id             - retrieve a redacted document
POST /documents/:id/unredact    - provide key, get original text back
GET  /search?keyword=X          - search documents by redacted keyword (auth required)
```

Authentication: JWT with role-based access — `READER` role for redacted content, `CLASSIFIED` role for keyword search and unredaction.
Rate limiting and audit logging on all unredaction endpoints.
