import { checkTitle, listPages, parseLinks, readPage } from "../pages";

export const linksUsage = "Usage: wiki links <title>";

/**
 * `wiki links <title>`: prints the title of each page that links to the given
 * page with `[[title]]`, one per line, in `wiki list` order. Each page is
 * listed once, and a page linking to itself is left out. The page itself
 * doesn't have to exist, so dangling links can be found too. The arguments
 * are joined with spaces, like `wiki show`. Returns the exit code.
 */
export default function links(args: string[]): number {
  const title = args.join(" ").trim();
  if (title === "") {
    console.error(linksUsage);
    return 1;
  }
  try {
    checkTitle(title);
  } catch (err) {
    console.error(`wiki links: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  }

  const linkers = listPages().filter(
    (page) => page !== title && parseLinks(readPage(page)).includes(title),
  );
  if (linkers.length === 0) {
    console.error(`wiki links: no pages link to "${title}"`);
    return 0;
  }
  for (const page of linkers) console.log(page);
  return 0;
}
