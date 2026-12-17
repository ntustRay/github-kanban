import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { MaintenanceTagCheckbox } from "../src/components/maintenance-tag-checkbox";
import { NpmPackage } from "../src/components/npm-package";
import { editSchema, hasNpmTag, normalizeTags } from "../src/lib/model";
import { lookupRelease } from "../src/lib/npm";

test("npm tags normalize without overwriting other tags", () => {
  expect(normalizeTags(["QA", "NPM", "npm", "不再維護"])).toEqual([
    "QA",
    "npm",
    "不再維護",
  ]);
  expect(hasNpmTag(["Npm"])).toBe(true);
  expect(hasNpmTag(["npm-tools"])).toBe(false);
});

test("multiple names, scoped names, deduplication and explicit clearing", () => {
  expect(
    editSchema.parse({
      version: 1,
      npmPackages: ["@scope/core", " core ", "core"],
    }).npmPackages,
  ).toEqual(["@scope/core", "core"]);
  expect(editSchema.parse({ version: 1, npmPackages: [] }).npmPackages).toEqual(
    [],
  );
  expect(
    editSchema.parse({ version: 1, tags: [] }).npmPackages,
  ).toBeUndefined();
  for (const name of [
    "@a/",
    "../x",
    "a/b",
    "a?c",
    "//example.org",
    "a%2fb",
    "x".repeat(215),
  ]) {
    expect(
      editSchema.safeParse({ version: 1, npmPackages: [name] }).success,
    ).toBe(false);
  }
  expect(
    editSchema.safeParse({ version: 1, npmPackages: Array(21).fill("core") })
      .success,
  ).toBe(false);
});
test("checkbox disables addition at the limit but still allows removal", () => {
  const tags = Array.from({ length: 8 }, (_, index) => String(index));
  const checkbox = (tags: string[]) =>
    renderToStaticMarkup(
      <MaintenanceTagCheckbox
        tags={tags}
        tag="npm"
        disabled={false}
        onChange={() => {}}
      />,
    );
  expect(checkbox(tags)).toContain("disabled");
  tags[0] = "NPM";
  expect(checkbox(tags)).toContain("checked");
  expect(checkbox(tags)).not.toContain("disabled");
});

test("rendering a tracked package only shows a link and manual lookup", () => {
  const html = renderToStaticMarkup(<NpmPackage name="@demo/core" />);
  expect(html).toContain("https://www.npmjs.com/package/@demo/core");
  expect(html).toContain("查版本");
  expect(html).toContain("noreferrer");
});

test("lookup sends only a validated package name to the registry", async () => {
  let sent = "";
  let options: RequestInit = {};
  const request = async (url: string, init: RequestInit) => {
    sent = url;
    options = init;
    return Response.json({ name: "@scope/core", version: "1.0.1" });
  };
  expect(await lookupRelease("../other", request)).toBe("名稱無效");
  expect(sent).toBe("");
  expect(await lookupRelease("@scope/core", request)).toBe("v1.0.1");
  expect(sent).toBe("https://registry.npmjs.org/@scope%2Fcore/latest");
  expect(options).toMatchObject({
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
  });
});
test("lookup separates hidden or missing, unavailable, mismatched and deprecated versions", async () => {
  expect(
    await lookupRelease(
      "core",
      async () => new Response(null, { status: 404 }),
    ),
  ).toBe("查無公開版本");
  expect(
    await lookupRelease(
      "core",
      async () => new Response(null, { status: 429 }),
    ),
  ).toBe("查詢失敗");
  expect(
    await lookupRelease("core", async () => {
      throw Error("offline");
    }),
  ).toBe("查詢失敗");
  expect(
    await lookupRelease("core", async () =>
      Response.json({ name: "other", version: "2" }),
    ),
  ).toBe("回應異常");
  expect(
    await lookupRelease("core", async () =>
      Response.json({ name: "core", version: "1.0.0", deprecated: "old" }),
    ),
  ).toBe("已棄用 · 1.0.0");
});
