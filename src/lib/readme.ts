export const START = "<!-- devgarden:start -->";
export const END = "<!-- devgarden:end -->";

/** Replace the text between the markers. Each marker must appear exactly once, on its own line. Every byte outside them is kept. */
export function updateReadme(text: string, block: string): string {
  const at = (marker: string) => {
    const found = [...text.matchAll(new RegExp(`^[^\\S\\n]*${marker}[^\\S\\n]*$`, "gm"))];
    return found.length === 1 ? { start: found[0].index, end: found[0].index + found[0][0].length } : null;
  };
  const s = at(START), e = at(END);
  if (!s || !e || e.start < s.start) throw new Error(`README must contain ${START} and then ${END}, each exactly once on its own line`);
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  return text.slice(0, text.indexOf("\n", s.end) + 1) + block.split("\n").join(eol) + eol + text.slice(e.start);
}
