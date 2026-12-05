import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { RepositoryWorkflows } from "../src/components/repository-workflows";
import { WorkflowJobs } from "../src/components/workflow-diagram";
import { emptyGuide, type Guide } from "../src/lib/guide-model";

const repoUrl = "https://github.com/sample/board";
const project: NonNullable<Guide["project"]> = {
  schemaVersion: 1,
  kind: "web-app",
  entrypoints: [{ path: "src/board.ts", purpose: "Board" }],
  commands: {},
};
const trail: NonNullable<Guide["repoTrail"]> = {
  schema: "repotrail/workflow-v1",
  snapshotId: "a".repeat(64),
  partial: false,
  totals: { modules: 2, connections: 1, annotations: 0 },
  modules: [
    { id: "board", label: "Board UI" },
    { id: "api", label: "API client" },
  ],
  annotations: [],
  connections: [
    {
      from: "board",
      to: "api",
      kind: "calls",
      count: 3,
      evidence: { path: "src/client.ts", line: 18 },
    },
  ],
};
function renderGuide(fields: Partial<Guide>) {
  return renderToStaticMarkup(
    <RepositoryWorkflows
      guide={{ ...emptyGuide, ...fields }}
      repoUrl={repoUrl}
    />,
  );
}
function elements(html: string, selector: string) {
  const matches: { attributes: Record<string, string>; text: string }[] = [];
  new HTMLRewriter()
    .on(selector, {
      element(element) {
        matches.push({
          attributes: Object.fromEntries(element.attributes),
          text: "",
        });
      },
      text(chunk) {
        matches[matches.length - 1].text += chunk.text;
      },
    })
    .transform(html);
  return matches;
}

describe("project workflow view", () => {
  test("opens the authored flow first and links every step in declared order", () => {
    const html = renderGuide({
      project: {
        ...project,
        workflows: [
          {
            id: "open-card",
            title: "開啟卡片",
            steps: [
              { label: "選擇卡片", path: "src/board.ts" },
              { label: "載入文件", path: "api/[repoId]/read.ts", line: 42 },
            ],
          },
        ],
      },
      repoTrail: trail,
    });
    expect(elements(html, "h3").map((node) => node.text)).toEqual(["開啟卡片"]);
    expect(elements(html, "ol li strong").map((node) => node.text)).toEqual([
      "選擇卡片",
      "載入文件",
    ]);
    expect(
      elements(html, "ol li a").map((node) => node.attributes.href),
    ).toEqual([
      `${repoUrl}/blob/HEAD/src/board.ts`,
      `${repoUrl}/blob/HEAD/api/%5BrepoId%5D/read.ts#L42`,
    ]);
  });

  test("renders a source-backed relation for a legacy manifest without authored steps", () => {
    const html = renderGuide({ project, repoTrail: trail });
    const label = elements(html, "section figure").map(
      (node) => node.attributes["aria-label"],
    );
    expect(label).toEqual(["board → api"]);
    expect(elements(html, "section strong").map((node) => node.text)).toEqual([
      "Board UI",
      "API client",
    ]);
    expect(
      elements(html, "section a").map((node) => node.attributes.href),
    ).toEqual([`${repoUrl}/blob/HEAD/src/client.ts#L18`]);
    expect(elements(html, "ol li")).toHaveLength(0);
  });

  test("distinguishes a missing snapshot from a snapshot without relationships", () => {
    const missing = renderGuide({ project });
    const indexed = renderGuide({
      project,
      repoTrail: {
        ...trail,
        connections: [],
        totals: { ...trail.totals, connections: 0 },
      },
    });
    expect(missing).toContain("尚未提供流程步驟或 RepoTrail 快照");
    expect(indexed).toContain("沒有可繪製的流程註解或跨模組關係");
    for (const html of [missing, indexed]) {
      expect(elements(html, "ol li")).toHaveLength(0);
      expect(elements(html, "section figure")).toHaveLength(0);
    }
  });
});

describe("GitHub Actions dependency diagram", () => {
  test("renders each job once and only the declared branches and join edges", () => {
    const jobs = [
      { id: "publish", needs: ["lint", "test"] },
      { id: "lint", needs: ["build"] },
      { id: "build", needs: [] },
      { id: "test", needs: ["build"] },
    ];
    const html = renderToStaticMarkup(<WorkflowJobs jobs={jobs} />);
    const buttons = elements(html, "button[aria-pressed]");
    expect(buttons.map((node) => node.text).sort()).toEqual([
      "build",
      "lint",
      "publish",
      "test",
    ]);
    const wires = elements(html, "path[data-from][data-to]").map(
      ({ attributes }) =>
        [attributes["data-from"], attributes["data-to"]].join(" → "),
    );
    expect(wires.sort()).toEqual([
      "build → lint",
      "build → test",
      "lint → publish",
      "test → publish",
    ]);
  });

  test("keeps missing dependencies and cycles out of the graph and names each unresolved job", () => {
    const jobs = [
      { id: "valid", needs: [] },
      { id: "blocked", needs: ["absent"] },
      { id: "cycle-a", needs: ["cycle-b"] },
      { id: "cycle-b", needs: ["cycle-a"] },
    ];
    const html = renderToStaticMarkup(<WorkflowJobs jobs={jobs} />);
    expect(elements(html, "button").map((node) => node.text)).toEqual([
      "valid",
    ]);
    expect(elements(html, "path[data-from]")).toHaveLength(0);
    expect(html).toContain("無法排列的 job");
    expect(elements(html, "li").map((node) => node.text)).toEqual([
      "blocked · 等待 absent",
      "cycle-a · 等待 cycle-b",
      "cycle-b · 等待 cycle-a",
    ]);
  });
});
