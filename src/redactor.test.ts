/**
 * Tests for Document Redactor
 * Run: ts-node src/redactor.test.ts
 */

import { parseKeywords, redact, unredact } from "./redactor";

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void): void {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err}`);
    failed++;
  }
}

function assertEqual<T>(actual: T, expected: T, msg?: string): void {
  if (actual !== expected) {
    throw new Error(
      `${msg ? msg + ": " : ""}expected "${expected}", got "${actual}"`
    );
  }
}

function assertContains(haystack: string[], needle: string): void {
  if (!haystack.includes(needle)) {
    throw new Error(`Expected array to contain "${needle}", got: ${JSON.stringify(haystack)}`);
  }
}

console.log("\n=== parseKeywords ===");

test("parses space-separated words", () => {
  const result = parseKeywords("Hello world beer");
  assertContains(result, "Hello");
  assertContains(result, "world");
  assertContains(result, "beer");
});

test("parses comma-separated words", () => {
  const result = parseKeywords("Hello, world, beer");
  assertContains(result, "Hello");
  assertContains(result, "world");
  assertContains(result, "beer");
});

test("parses double-quoted phrases", () => {
  const result = parseKeywords('"Boston Red Sox"');
  assertContains(result, "Boston Red Sox");
});

test("parses single-quoted phrases", () => {
  const result = parseKeywords("'Pepperoni Pizza'");
  assertContains(result, "Pepperoni Pizza");
});

test("parses mixed input from spec", () => {
  const result = parseKeywords(`Hello world "Boston Red Sox", 'Pepperoni Pizza', 'Cheese Pizza', beer`);
  assertContains(result, "Hello");
  assertContains(result, "world");
  assertContains(result, "Boston Red Sox");
  assertContains(result, "Pepperoni Pizza");
  assertContains(result, "Cheese Pizza");
  assertContains(result, "beer");
});

console.log("\n=== Part 1: redact() without key ===");

test("replaces keyword with XXXX", () => {
  const result = redact("Hello", "Hello world!");
  assertEqual(result, "XXXX world!");
});

test("is case-insensitive", () => {
  const result = redact("hello", "Hello HELLO hello world");
  assertEqual(result, "XXXX XXXX XXXX world");
});

test("replaces phrase", () => {
  const result = redact('"Boston Red Sox"', "The Boston Red Sox won!");
  assertEqual(result, "The XXXX won!");
});

test("replaces multiple keywords", () => {
  const result = redact("beer world", "Hello world, have a beer!");
  assertEqual(result, "Hello XXXX, have a XXXX!");
});

test("longer phrase takes precedence over subword", () => {
  // 'Boston Red Sox' should be replaced before 'Boston' alone
  const result = redact('Boston "Boston Red Sox"', "The Boston Red Sox and Boston Celtics");
  assertEqual(result, "The XXXX and XXXX Celtics");
});

test("handles document with no matches", () => {
  const result = redact("zebra", "The quick brown fox");
  assertEqual(result, "The quick brown fox");
});

test("handles empty keyword string", () => {
  const result = redact("", "Hello world");
  assertEqual(result, "Hello world");
});

test("handles special regex chars in keywords", () => {
  const result = redact("C++", "We use C++ and Java");
  assertEqual(result, "We use XXXX and Java");
});

console.log("\n=== Part 2: redact() with key + unredact() ===");

test("redact with key uses encrypted markers (not XXXX)", () => {
  const result = redact("secret", "The secret agent", "mykey");
  assertEqual(result.includes("XXXX"), false);
  assertEqual(result.includes("{{REDACTED:"), true);
});

test("unredact restores original text", () => {
  const key = "mykey123";
  const original = "The secret agent completed the mission";
  const redacted = redact("secret agent", original, key);
  const restored = unredact(key, redacted);
  assertEqual(restored, original);
});

test("unredact restores multiple redacted terms", () => {
  const key = "testkey";
  const original = "Hello world, the Boston Red Sox won!";
  const redacted = redact(`Hello "Boston Red Sox"`, original, key);
  const restored = unredact(key, redacted);
  assertEqual(restored, original);
});

test("unredact preserves case of original text", () => {
  const key = "mykey";
  const original = "The HELLO hello Hello";
  const redacted = redact("hello", original, key);
  const restored = unredact(key, redacted);
  assertEqual(restored, original);
});

test("wrong key does NOT restore correctly", () => {
  const key = "correctkey";
  const wrongKey = "wrongkey";
  const original = "The secret agent";
  const redacted = redact("secret", original, key);
  const restored = unredact(wrongKey, redacted);
  assertEqual(restored !== original, true);
});

test("plain XXXX (no key) cannot be unredacted (no markers)", () => {
  const result = redact("secret", "The secret agent");
  const restored = unredact("anykey", result);
  assertEqual(restored, "The XXXX agent"); // XXXX stays as-is
});

console.log("\n=== Results ===");
console.log(`  Passed: ${passed}`);
console.log(`  Failed: ${failed}`);

if (failed > 0) {
  process.exit(1);
}
