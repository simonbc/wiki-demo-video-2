import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import search, { searchUsage } from "../src/commands/search";
import { match } from "../src/highlight";
import { writePage } from "../src/pages";

let dir: string;
let oldCwd: string;
let oldNoColor: string | undefined;
let oldIsTTY: boolean;
let log: ReturnType<typeof spyOn>;
let error: ReturnType<typeof spyOn>;

beforeEach(() => {
  oldCwd = process.cwd();
  dir = mkdtempSync(join(tmpdir(), "wiki-search-"));
  process.chdir(dir);
  oldNoColor = process.env.NO_COLOR;
  oldIsTTY = process.stdout.isTTY;
  log = spyOn(console, "log").mockImplementation(() => {});
  error = spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  log.mockRestore();
  error.mockRestore();
  if (oldNoColor === undefined) delete process.env.NO_COLOR;
  else process.env.NO_COLOR = oldNoColor;
  process.stdout.isTTY = oldIsTTY;
  process.chdir(oldCwd);
  rmSync(dir, { recursive: true, force: true });
});

function withColor(on: boolean) {
  if (on) delete process.env.NO_COLOR;
  else process.env.NO_COLOR = "1";
  process.stdout.isTTY = on;
}

function lines(): string[] {
  return log.mock.calls.map((c: unknown[]) => c[0] as string);
}

test("matches case-insensitively and highlights the text as written", () => {
  withColor(true);
  writePage("Home", "# Home\nThe Wiki is a wiki.  \n");
  expect(search(["WIKI"])).toBe(0);
  expect(lines()).toEqual([`Home: The ${match("Wiki", true)} is a ${match("wiki", true)}.`]);
});

test("prints every matching line of every matching page, in list order", () => {
  withColor(false);
  writePage("Zebra", "cat\n");
  writePage("Apple", "a cat\nno\r\nCat and cat\n");
  writePage("Middle", "nothing here\n");
  expect(search(["cat"])).toBe(0);
  expect(lines()).toEqual(["Apple: a cat", "Apple: Cat and cat", "Zebra: cat"]);
});

test("NO_COLOR turns highlighting off even on a terminal", () => {
  withColor(true);
  process.env.NO_COLOR = "1";
  writePage("Home", "hello world\n");
  expect(search(["world"])).toBe(0);
  expect(lines()).toEqual(["Home: hello world"]);
});

test("an empty NO_COLOR doesn't turn highlighting off, per no-color.org", () => {
  withColor(true);
  process.env.NO_COLOR = "";
  writePage("Home", "hello world\n");
  expect(search(["world"])).toBe(0);
  expect(lines()).toEqual([`Home: hello ${match("world", true)}`]);
});

test("output that isn't a terminal is plain, without NO_COLOR", () => {
  withColor(true);
  process.stdout.isTTY = false;
  writePage("Home", "hello world\n");
  expect(search(["world"])).toBe(0);
  expect(lines()).toEqual(["Home: hello world"]);
});

test("spaces in the query are part of what must match", () => {
  withColor(false);
  writePage("Home", "bobcat\na cat\n");
  expect(search([" cat"])).toBe(0);
  expect(lines()).toEqual(["Home: a cat"]);
});

test("joins the arguments into a multi-word query, matched literally", () => {
  withColor(false);
  writePage("Home", "two words here\ntwo\nwords\n(a.b)\naxb\n");
  expect(search(["two", "words"])).toBe(0);
  expect(lines()).toEqual(["Home: two words here"]);
  log.mockClear();
  expect(search(["(a.b)"])).toBe(0);
  expect(lines()).toEqual(["Home: (a.b)"]);
});

test("no matches prints nothing to stdout and fails", () => {
  writePage("Home", "hello\n");
  expect(search(["absent"])).toBe(1);
  expect(log).not.toHaveBeenCalled();
});

test("no pages folder counts as no matches", () => {
  expect(search(["anything"])).toBe(1);
  expect(log).not.toHaveBeenCalled();
});

test("an empty query prints the usage and fails", () => {
  expect(search([])).toBe(1);
  expect(error).toHaveBeenCalledWith(searchUsage);
  expect(search(["  "])).toBe(1);
  expect(log).not.toHaveBeenCalled();
});
