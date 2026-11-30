import { match, useColor } from "../highlight";
import { listPages, readPage } from "../pages";

export const searchUsage = "Usage: wiki search <word>";

/** A case-insensitive pattern that matches the query literally. */
function queryPattern(query: string): RegExp {
  return new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");
}

/**
 * `wiki search <word>`: prints `<Title>: <line>` for each line of each page
 * that contains the query, case-insensitively, with every occurrence
 * highlighted. Pages come in `wiki list` order. The arguments are joined with
 * spaces, like `wiki show`, and matched as typed, spaces included. Returns 0 when something matched and 1 when
 * nothing did, like grep.
 */
export default function search(args: string[]): number {
  // Match the query as typed; trim only to spot an empty one.
  const query = args.join(" ");
  if (query.trim() === "") {
    console.error(searchUsage);
    return 1;
  }

  const pattern = queryPattern(query);
  const color = useColor();
  let found = false;
  for (const title of listPages()) {
    for (const raw of readPage(title).split(/\r?\n/)) {
      const line = raw.trimEnd();
      pattern.lastIndex = 0;
      if (!pattern.test(line)) continue;
      found = true;
      console.log(`${title}: ${line.replace(pattern, (m) => match(m, color))}`);
    }
  }

  if (!found) {
    console.error(`wiki search: no pages contain "${query}"`);
    return 1;
  }
  return 0;
}
