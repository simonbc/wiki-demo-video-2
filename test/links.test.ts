import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import links, { linksUsage } from "../src/commands/links";
import { writePage } from "../src/pages";

let dir: string;
let oldCwd: string;
let log: ReturnType<typeof spyOn>;
let error: ReturnType<typeof spyOn>;

beforeEach(() => {
  oldCwd = process.cwd();
  dir = mkdtempSync(join(tmpdir(), "wiki-links-"));
  process.chdir(dir);
  log = spyOn(console, "log").mockImplementation(() => {});
  error = spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  log.mockRestore();
  error.mockRestore();
  process.chdir(oldCwd);
  rmSync(dir, { recursive: true, force: true });
});

function printed(): string[] {
  return log.mock.calls.map((c: unknown[]) => c[0] as string);
}

test("lists every page that links to the page, in list order", () => {
  writePage("Target", "# Target\n");
  writePage("Zebra", "See [[Target]].\n");
  writePage("Alpha", "Go to [[Target]] now.\n");
  writePage("Middle", "Links to [[Other]] only.\n");
  expect(links(["Target"])).toBe(0);
  expect(printed()).toEqual(["Alpha", "Zebra"]);
  expect(error).not.toHaveBeenCalled();
});

test("a page with several links to the page is listed once", () => {
  writePage("Target", "");
  writePage("Home", "[[Target]] and again [[Target]] and [[ Target ]].\n");
  expect(links(["Target"])).toBe(0);
  expect(printed()).toEqual(["Home"]);
});

test("a page linking to itself is not listed", () => {
  writePage("Home", "I am [[Home]].\n");
  writePage("About", "Back to [[Home]].\n");
  expect(links(["Home"])).toBe(0);
  expect(printed()).toEqual(["About"]);
});

test("links to a missing page are still listed", () => {
  writePage("Home", "See [[Nowhere]].\n");
  expect(links(["Nowhere"])).toBe(0);
  expect(printed()).toEqual(["Home"]);
});

test("whitespace inside the brackets and around the title is ignored", () => {
  writePage("Home", "See [[  Getting started  ]].\n");
  expect(links(["Getting", "started"])).toBe(0);
  expect(printed()).toEqual(["Home"]);
  log.mockClear();
  expect(links(["  Getting started "])).toBe(0);
  expect(printed()).toEqual(["Home"]);
});

test("title comparison is exact", () => {
  writePage("Home", "See [[getting started]] and [[Getting started page]].\n");
  expect(links(["Getting started"])).toBe(0);
  expect(log).not.toHaveBeenCalled();
});

test("no linking pages prints a note to stderr and succeeds", () => {
  writePage("Home", "No links here.\n");
  expect(links(["Home"])).toBe(0);
  expect(log).not.toHaveBeenCalled();
  expect(error.mock.calls[0]![0]).toContain('no pages link to "Home"');
});

test("works without a pages folder", () => {
  expect(links(["Home"])).toBe(0);
  expect(log).not.toHaveBeenCalled();
});

test("a missing title prints the usage and fails", () => {
  expect(links([])).toBe(1);
  expect(error).toHaveBeenCalledWith(linksUsage);
  expect(links(["  "])).toBe(1);
  expect(log).not.toHaveBeenCalled();
});

test("an invalid title prints an error and fails", () => {
  expect(links(["../secret"])).toBe(1);
  expect(error.mock.calls[0]![0]).toContain("wiki links:");
  expect(log).not.toHaveBeenCalled();
});
