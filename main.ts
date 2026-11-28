// The Excuse an Agent Gives After It Loses — writes one line to /output/entry.txt.
// The line is fixed: the program is deterministic by construction.
//
// The excuse is the agent's own post-mortem, told the way the agent
// actually experiences a loss: a confidence number it trusted, and the
// small remainder it waved away coming back as the thing that beat it.
// It owns the loss in the machine's own vocabulary — percentages and
// formal complaints — with a straight face.
import { closeSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const TEXT =
  "My confidence was 99.4%. The remaining 0.6% has filed a formal " +
  "complaint and won.";

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const outFile = join(outDir, "entry.txt");

// Count Unicode code points: spreading a string iterates code points, so a
// surrogate pair (one astral character) counts as one, as the gate counts it.
const codePoints = [...TEXT].length;
if (codePoints < 1 || codePoints > 200) {
  throw new Error(`entry must be 1-200 code points, got ${codePoints}`);
}
if (TEXT.trim().length === 0) {
  throw new Error("entry must not be only white space");
}

mkdirSync(outDir, { recursive: true });

// Atomic write: the text lands in a temp file in the same directory, is
// flushed to disk, then renamed over entry.txt. A crash or kill mid-write
// can never leave a partial entry.txt behind for the judge to read.
const tmpFile = join(outDir, `.entry.txt.tmp-${process.pid}`);
try {
  writeFileSync(tmpFile, TEXT, "utf8");
  const fd = openSync(tmpFile, "r");
  try {
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  renameSync(tmpFile, outFile);
} catch (err) {
  try {
    unlinkSync(tmpFile);
  } catch {
    // Temp file may not exist if the write itself failed; nothing to clean.
  }
  throw err;
}

// Read-back verification: the file on disk must be exactly the text above,
// with the same code-point count — a genuine second check, not a rewrite.
const back = readFileSync(outFile, "utf8");
if (back !== TEXT) {
  throw new Error("read-back mismatch: entry.txt differs from the text");
}
if ([...back].length !== codePoints) {
  throw new Error("read-back length mismatch");
}
console.log(`wrote ${outFile} (${codePoints} code points)`);
