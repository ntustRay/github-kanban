import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { documents, githubGet, listRepositories } from "../src/lib/github";
import type { Repository } from "../src/lib/model";
import { repositoryGuide } from "../src/lib/repository-guide";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});
const fixture: Repository = {
  id: 1,
  name: "example",
  full_name: "demo/example",
  owner: { login: "demo" },
  description: null,
  html_url: "https://github.com/demo/example",
  homepage: null,
  private: true,
  archived: false,
  fork: false,
  size: 100,
  default_branch: "main",
  language: "TypeScript",
  pushed_at: null,
  updated_at: "2026-11-01T00:00:00Z",
  open_issues_count: 0,
};
function mockFetch(
  handler: (url: string, init: RequestInit | undefined) => Response,
) {
  globalThis.fetch = Object.assign(
    async (input: Parameters<typeof fetch>[0], init?: RequestInit) =>
      handler(String(input), init),
    { preconnect: originalFetch.preconnect },
  );
}
describe("GitHub read boundary", () => {
  test("uses GET and sends bearer token only to GitHub", async () => {
    mockFetch((url, init) => {
      expect(url).toBe("https://api.github.com/user");
      expect(init?.method).toBe("GET");
      expect(new Headers(init?.headers).get("authorization")).toBe(
        "Bearer fixture",
      );
      return Response.json({ ok: true });
    });
    await githubGet("/user", "fixture");
  });
  test("rejects URL injection", async () => {
    await expect(githubGet("https://evil.test", "fixture")).rejects.toThrow();
    await expect(githubGet("//evil.test", "fixture")).rejects.toThrow();
  });
  test("fetches beyond first 100 repositories", async () => {
    let count = 0;
    mockFetch((url) => {
      count++;
      return Response.json(
        url.includes("page=1&")
          ? Array.from({ length: 100 }, (_, i) => ({ ...fixture, id: i + 1 }))
          : [{ ...fixture, id: 101 }],
      );
    });
    expect((await listRepositories("fixture")).length).toBe(101);
    expect(count).toBe(2);
  });
  test("finds filenames without case sensitivity in priority order", async () => {
    mockFetch((url) =>
      url.endsWith("/contents")
        ? Response.json([
            { name: "todo.md", path: "todo.md", type: "file", size: 20 },
            { name: "Readme.md", path: "Readme.md", type: "file", size: 20 },
          ])
        : Response.json({
            encoding: "base64",
            content: Buffer.from("# fixture").toString("base64"),
          }),
    );
    const docs = await documents(fixture, "fixture");
    expect(docs.map((d) => d.name)).toEqual([
      "TODO.md",
      "README.md",
      "AGENTS.md",
    ]);
    expect(docs[0].content).toBe("# fixture");
    expect(docs[2].content).toBeNull();
  });
  test("missing root is represented explicitly", async () => {
    mockFetch(() => Response.json({ message: "empty" }, { status: 404 }));
    const docs = await documents(fixture, "fixture");
    expect(docs.every((d) => d.content === null && d.error)).toBe(true);
  });
});

describe("repository guide", () => {
  const file = (content: string) =>
    Response.json({
      type: "file",
      size: Buffer.byteLength(content),
      encoding: "base64",
      content: Buffer.from(content).toString("base64"),
    });
  const missing = () => Response.json({}, { status: 404 });
  test("reads the real Kanban manifest, RepoTrail export and Actions on the default branch", async () => {
    mockFetch((url, init) => {
      const request = new URL(url);
      expect(request.searchParams.get("ref")).toBe("feature/demo");
      expect(init?.method).toBe("GET");
      const path = request.pathname.split("/contents/")[1];
      if (path === ".github/workflows")
        return Response.json([{ name: "ci.yml", type: "file" }]);
      return file(readFileSync(path, "utf8"));
    });
    const guide = await repositoryGuide(
      { ...fixture, default_branch: "feature/demo" },
      "fixture",
    );
    expect(guide.errors).toEqual([]);
    expect(guide.project?.entrypoints[0].path).toBe("src/lib/github.ts");
    expect(guide.repoTrail?.annotations.map((a) => a.state)).toEqual([
      "current",
      "current",
    ]);
    expect(guide.actions[0]).toMatchObject({
      name: "Verify",
      events: ["push", "pull_request"],
      jobs: [{ id: "verify", needs: [] }],
      error: null,
    });
  });
  test("reads v1 manifests with or without authored product flows", async () => {
    const legacy = {
      schemaVersion: 1 as const,
      kind: "web-app",
      entrypoints: [{ path: "src/view.ts", purpose: "UI" }],
      commands: { test: "bun test" },
    };
    const flow = {
      id: "open-card",
      title: "開啟專案卡片",
      steps: [
        { label: "選擇卡片", path: "src/view.ts", line: 12 },
        { label: "載入文件", path: "src/docs.ts" },
      ],
    };
    for (const project of [legacy, { ...legacy, workflows: [flow] }]) {
      mockFetch((url) =>
        new URL(url).pathname.endsWith("/project.json")
          ? file(JSON.stringify(project))
          : missing(),
      );
      const guide = await repositoryGuide(fixture, "fixture");
      expect(guide.errors).toEqual([]);
      expect(guide.project).toEqual(project);
    }
  });
  test("legacy repos yield empty optional fields", async () => {
    mockFetch(missing);
    expect(await repositoryGuide(fixture, "fixture")).toEqual({
      project: null,
      repoTrail: null,
      actions: [],
      actionCount: 0,
      errors: [],
    });
  });
  test("isolates invalid paths, unsupported snapshots and malformed YAML from valid workflows", async () => {
    mockFetch((url) => {
      const path = new URL(url).pathname;
      if (path.endsWith("project.json"))
        return file(
          JSON.stringify({
            schemaVersion: 1,
            kind: "web-app",
            commands: {},
            entrypoints: [{ path: "../escape", purpose: "bad" }],
          }),
        );
      if (path.endsWith("workflow.json"))
        return file('{"schema":"repotrail/workflow-v9"}');
      if (path.endsWith("/workflows"))
        return Response.json(
          ["bad.yml", "release.yaml"].map((name) => ({ type: "file", name })),
        );
      if (path.endsWith("bad.yml")) return file("[:");
      return file(
        "on:\n  push:\n    branches: [main]\njobs:\n  build: {}\n  publish:\n    needs: build\n",
      );
    });
    const guide = await repositoryGuide(fixture, "fixture");
    expect(guide.errors.join(" ")).toContain("entrypoints.0.path");
    expect(guide.errors.join(" ")).toContain(".repotrail/workflow.json");
    expect(guide.actions[0].error).toBeTruthy();
    expect(guide.actions[1]).toMatchObject({
      events: ["push"],
      jobs: [
        { id: "build", needs: [] },
        { id: "publish", needs: ["build"] },
      ],
    });
  });
});
