import { afterEach, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import {
  ArchitectureDocument,
  architectureHref,
} from "../src/components/architecture-document";
import { architecturePath, guideSchema } from "../src/lib/guide-model";
import type { Repository } from "../src/lib/model";
import { repositoryGuide } from "../src/lib/repository-guide";

const repo: Repository = {
  id: 1,
  name: "sample",
  full_name: "sample/sample",
  owner: { login: "sample" },
  html_url: "https://github.com/sample/sample",
  fork: false,
  private: true,
  archived: false,
  size: 10,
  default_branch: "release/test",
  description: null,
  language: null,
  pushed_at: null,
  updated_at: "2026-12-01T00:00:00Z",
  open_issues_count: 0,
};
const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});
function content(text: string) {
  return Response.json({
    type: "file",
    encoding: "base64",
    size: Buffer.byteLength(text),
    content: Buffer.from(text).toString("base64"),
  });
}
const manifest = {
  schemaVersion: 1,
  kind: "web-app",
  entrypoints: [{ path: architecturePath, purpose: "專案架構" }],
  commands: {},
};
function setup(project: unknown, readArchitecture: () => Response) {
  const requests: string[] = [];
  globalThis.fetch = Object.assign(
    async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      const url = new URL(String(input));
      expect(url.origin).toBe("https://api.github.com");
      expect(init?.method).toBe("GET");
      expect(new Headers(init?.headers).get("Authorization")).toBe(
        "Bearer test-token",
      );
      expect(url.searchParams.get("ref")).toBe(repo.default_branch);
      const path = url.pathname.split("/contents/")[1];
      requests.push(path);
      if (path === "project.json") return content(JSON.stringify(project));
      if (path === architecturePath) return readArchitecture();
      return Response.json({}, { status: 404 });
    },
    { preconnect: originalFetch.preconnect },
  );
  return requests;
}
test("reads only the declared canonical architecture document on the repo's default branch", async () => {
  const requests = setup({ ...manifest, workflows: [] }, () =>
    content("# 已知架構"),
  );
  const guide = await repositoryGuide(repo, "test-token");
  expect(guide.errors).toEqual([]);
  expect(guide.architecture).toEqual({
    path: architecturePath,
    content: "# 已知架構",
  });
  expect(guideSchema.safeParse(guide).success).toBe(true);
  expect(requests.filter((p) => p === architecturePath)).toHaveLength(1);
});
test("old payloads, undeclared docs and explicit workflows need no fallback request", async () => {
  const step = { label: "Start", path: "src/main.ts" };
  for (const project of [
    {
      ...manifest,
      entrypoints: [{ path: "docs/architecture.md", purpose: "guide" }],
    },
    {
      ...manifest,
      workflows: [{ id: "start", title: "Start", steps: [step] }],
    },
  ]) {
    const requests = setup(project, () => content("should not be read"));
    const guide = await repositoryGuide(repo, "test-token");
    expect(guide.architecture).toBeUndefined();
    expect(requests).not.toContain(architecturePath);
    expect(guideSchema.safeParse(guide).success).toBe(true);
  }
});
test("missing or oversized documents report an isolated error and preserve the manifest", async () => {
  for (const read of [
    () => Response.json({}, { status: 404 }),
    () => content("界".repeat(21846)),
  ]) {
    setup(manifest, read);
    const guide = await repositoryGuide(repo, "test-token");
    expect(guide.architecture).toBeNull();
    expect(guide.project?.kind).toBe("web-app");
    expect(guide.errors).toHaveLength(1);
    expect(guide.errors[0]).toStartWith(architecturePath);
  }
});
test("renders nested source links and disables raw HTML, outside-repo traversal and remote images", () => {
  const url = repo.html_url;
  const read = (href: string) => architectureHref(url, architecturePath, href);
  expect(read("../../src/app/%5BrepoId%5D/route.ts#L21")).toBe(
    url + "/blob/HEAD/src/app/%5BrepoId%5D/route.ts#L21",
  );
  expect(read("#section")).toBe(
    url + "/blob/HEAD/" + architecturePath + "#section",
  );
  expect(read("/README.md")).toBe(url + "/blob/HEAD/README.md");
  for (const href of [
    "../../../private",
    "%2E%2E/%2E%2E/%2E%2E/private",
    "..%2f..%2fprivate",
    "//example.test/x",
    "javascript:alert(1)",
  ]) {
    expect(read(href)).toBeNull();
  }
  const markup = renderToStaticMarkup(
    <ArchitectureDocument
      repoUrl={url}
      open
      document={{
        path: architecturePath,
        content:
          '[入口](../../src/main.ts)\n\n![圖](https://example.test/image.png)\n\n<iframe src="https://example.test/"></iframe>',
      }}
    />,
  );
  expect(markup).toContain("架構文件");
  expect(markup).toContain(url + "/blob/HEAD/src/main.ts");
  expect(markup).not.toContain("<img");
  expect(markup).not.toContain("<iframe");
});
