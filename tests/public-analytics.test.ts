import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const script = readFileSync(
  new URL("../public/public-page-analytics.js", import.meta.url),
  "utf8",
);
const production = "https://github-kanban-ntustray.vercel.app";

function visit(url: string, doNotTrack = "0", referrer = "", accepted = true) {
  const dataLayer: unknown[][] = [];
  const tags: { src: string }[] = [];
  runInNewContext(script, {
    URL,
    document: {
      referrer,
      currentScript: { dataset: { measurementId: "G-EXAMPLE123" } },
      createElement: () => ({}),
      head: {
        appendChild(tag: { src: string; onload?: () => void }) {
          if (tag.src === "/mr-consent-0.1.3.js") tag.onload?.();
          else tags.push(tag);
        },
      },
    },
    location: new URL(url),
    navigator: { doNotTrack },
    window: {
      dataLayer,
      MRConsent: {
        mountSite(site: string, id: string, start: () => void) {
          expect(site).toBe("github-kanban");
          expect(id).toBe("G-EXAMPLE123");
          if (accepted) start();
        },
      },
    },
  });
  return { dataLayer, tags };
}

test("does not queue commands or load Google before opt-in", () => {
  expect(visit(production, "0", "", false)).toEqual({ dataLayer: [], tags: [] });
});

test("sends one public page view from a clean URL", () => {
  const { dataLayer, tags } = visit(production + "/demo");
  expect(tags).toHaveLength(1);
  expect(dataLayer).toHaveLength(2);
  expect(Array.from(dataLayer[1])).toEqual([
    "config",
    "G-EXAMPLE123",
    {
      page_location: production + "/demo",
      page_referrer: "",
      page_title: "GitHub Kanban Demo",
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    },
  ]);
});

test("skips previews, private paths and Do Not Track", () => {
  expect(visit("https://preview.vercel.app/demo").tags).toHaveLength(0);
  expect(visit(production + "/api/auth/callback/github").tags).toHaveLength(0);
  expect(visit(production + "/demo", "1").tags).toHaveLength(0);
});

test("never loads the tag when the URL or referrer includes a query or fragment", () => {
  expect(visit(production + "/demo?token=example").tags).toHaveLength(0);
  expect(visit(production + "/demo#example").tags).toHaveLength(0);
  expect(visit(production, "0", "https://example.org/?key=x").tags).toHaveLength(0);
  expect(visit(production, "0", "https://example.org/#x").tags).toHaveLength(0);
});

test("keeps only the origin of a clean referrer", () => {
  const { dataLayer } = visit(production, "0", "https://example.org/private/note");
  expect(Array.from(dataLayer[1])[2]).toMatchObject({
    page_referrer: "https://example.org",
  });
});
