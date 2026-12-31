import fs from "fs";
import path from "path";

const ROOT = path.join(__dirname, "..");
const SOURCE = path.join(ROOT, "..");

function keysOf(value: unknown, prefix = ""): string[] {
  if (value === null || typeof value !== "object") {
    return [prefix];
  }
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    keysOf(child, prefix ? `${prefix}.${key}` : key),
  );
}

function load(locale: string, file: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(ROOT, locale, file), "utf8"));
}

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "__tests__" ? [] : sourceFiles(full);
    }
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

const files = fs.readdirSync(path.join(ROOT, "en")).filter((f) => f.endsWith(".json"));

describe("translations", () => {
  it("has the same files in English and Arabic", () => {
    const arabic = fs.readdirSync(path.join(ROOT, "ar")).filter((f) => f.endsWith(".json"));
    expect(arabic.sort()).toEqual([...files].sort());
  });

  it.each(files)("%s has the same keys in both languages", (file) => {
    expect(keysOf(load("ar", file)).sort()).toEqual(keysOf(load("en", file)).sort());
  });

  it("only references namespaces that exist", () => {
    const namespaces = new Set(files.map((file) => file.replace(/\.json$/, "")));
    const unknown = new Set<string>();
    for (const file of sourceFiles(SOURCE)) {
      const text = fs.readFileSync(file, "utf8");
      // t("ns:key") / t(`ns:key`) and useTranslation("ns") / (["a", "b"])
      for (const match of text.matchAll(/\bt\(\s*["'`]([a-z][a-z-]*):/g)) {
        if (!namespaces.has(match[1]!)) unknown.add(`${match[1]} in ${path.relative(SOURCE, file)}`);
      }
      for (const match of text.matchAll(/useTranslation\(\s*(\[[^\]]*\]|["'][a-z-]+["'])/g)) {
        for (const name of match[1]!.matchAll(/["']([a-z-]+)["']/g)) {
          if (!namespaces.has(name[1]!)) unknown.add(`${name[1]} in ${path.relative(SOURCE, file)}`);
        }
      }
    }
    expect([...unknown]).toEqual([]);
  });
});
