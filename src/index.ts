/**
 * CLI Entry Point - Meltwater Document Redactor
 *
 * Usage:
 *   ts-node src/index.ts redact <keywords> <document_text> [key]
 *   ts-node src/index.ts unredact <key> <redacted_text>
 *
 * Examples:
 *   ts-node src/index.ts redact 'Hello world "Boston Red Sox"' 'Hello there, the Boston Red Sox won the world series!'
 *   ts-node src/index.ts redact 'secret agent' 'The secret agent completed the mission' mykey123
 *   ts-node src/index.ts unredact mykey123 'The {{REDACTED:xxx}} completed the mission'
 */

import { redact, unredact } from "./redactor";

const args = process.argv.slice(2);
const command = args[0];

if (!command) {
  printUsage();
  process.exit(1);
}

switch (command) {
  case "redact": {
    const keywords = args[1];
    const text = args[2];
    const key = args[3]; // optional

    if (!keywords || !text) {
      console.error("Error: redact requires <keywords> and <document_text>");
      printUsage();
      process.exit(1);
    }

    const result = redact(keywords, text, key);
    console.log(result);
    break;
  }

  case "unredact": {
    const key = args[1];
    const redactedText = args[2];

    if (!key || !redactedText) {
      console.error("Error: unredact requires <key> and <redacted_text>");
      printUsage();
      process.exit(1);
    }

    const result = unredact(key, redactedText);
    console.log(result);
    break;
  }

  default:
    console.error(`Unknown command: ${command}`);
    printUsage();
    process.exit(1);
}

function printUsage(): void {
  console.log(`
Usage:
  ts-node src/index.ts redact <keywords> <document_text> [key]
  ts-node src/index.ts unredact <key> <redacted_text>

Part 1 - Redact without key (replaces with XXXX):
  ts-node src/index.ts redact 'Hello world "Boston Red Sox"' 'Hello there, Boston Red Sox won!'

Part 2 - Redact with key (enables unredaction):
  ts-node src/index.ts redact 'secret agent' 'The secret agent completed the mission' mykey

  Then unredact:
  ts-node src/index.ts unredact mykey '<redacted output from above>'
`);
}
