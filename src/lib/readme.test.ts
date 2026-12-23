import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { END, START, updateReadme } from "./readme";

test("replaces only between markers, keeps CRLF", () => {
  const out = updateReadme(`# Hi\r\n${START}\r\nold\r\n${END}\r\nbye`, "new");
  assert.equal(out, `# Hi\r\n${START}\r\nnew\r\n${END}\r\nbye`);
});

test("refuses missing or duplicated markers", () => {
  assert.throws(() => updateReadme("no markers", "x"));
  assert.throws(() => updateReadme(`${START}\n${END}\n${START}\n${END}`, "x"));
  assert.throws(() => updateReadme(`${END}\n${START}`, "x"));
});

test("everything outside the markers is kept, even with mixed line endings and no final newline", () => {
  const out = updateReadme(`a\r\nb\n  ${START}  \nold\n${END}\r\nc\n\nd`, "new");
  assert.ok(out.startsWith(`a\r\nb\n  ${START}  \nnew`));
  assert.ok(out.endsWith(`${END}\r\nc\n\nd`));
  assert.equal(updateReadme(out, "new"), out, "running twice changes nothing");
});

test("the package, lockfile and newest changelog entry agree on the version", () => {
  const read = (f: string) => readFileSync(f, "utf8");
  const { version } = JSON.parse(read("package.json"));
  const lock = JSON.parse(read("package-lock.json"));
  assert.deepEqual([lock.version, lock.packages[""].version, read("CHANGELOG.md").match(/^## (\d+\.\d+\.\d+)/m)?.[1]], [version, version, version]);
});
