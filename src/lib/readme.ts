export const START = "<!-- devgarden:start -->";
export const END = "<!-- devgarden:end -->";

/** Replace the text between the markers. Each marker must appear exactly once, on its own line. Keeps CRLF files CRLF. */
export function updateReadme(text: string, block: string): string {
  const lines = text.split(/\r?\n/);
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const s = lines.flatMap((l, i) => (l.trim() === START ? [i] : []));
  const e = lines.flatMap((l, i) => (l.trim() === END ? [i] : []));
  if (s.length !== 1 || e.length !== 1 || e[0] < s[0])
    throw new Error(`README must contain ${START} and then ${END}, each exactly once on its own line`);
  return [...lines.slice(0, s[0] + 1), ...block.split("\n"), ...lines.slice(e[0])].join(eol);
}
