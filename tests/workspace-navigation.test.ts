import { expect, test } from "bun:test";
import { workspaceHref, workspaceView } from "../src/lib/workspace-navigation";

test("old board URLs and unknown views resolve to the board", () => {
  for (const url of ["/", "/demo", "/demo?view=board", "/?view=unknown"]) {
    const { searchParams } = new URL(url, "https://example.test");
    expect(workspaceView(searchParams.get("view"))).toBe("board");
  }
  expect(workspaceView("agents")).toBe("agents");
  expect(workspaceView("workflows")).toBe("workflows");
});

test("workspace navigation preserves the pathname and scopes repository selection to workflows", () => {
  expect(workspaceHref("/demo", "board", "sample/repo")).toBe("/demo");
  expect(workspaceHref("/", "agents", "sample/repo")).toBe("/?view=agents");
  expect(workspaceHref("/demo", "workflows", null)).toBe(
    "/demo?view=workflows",
  );
  expect(workspaceHref("/team/demo", "workflows")).toBe(
    "/team/demo?view=workflows",
  );
});

test("repository query values round-trip without changing the view or adding parameters", () => {
  const name = "sample/資料 + &view=agents#foo";
  const url = new URL(
    workspaceHref("/demo", "workflows", name),
    "https://example.test",
  );
  expect(url.pathname).toBe("/demo");
  expect(url.hash).toBe("");
  expect(Array.from(url.searchParams)).toEqual([
    ["view", "workflows"],
    ["repo", name],
  ]);
  expect(workspaceView(url.searchParams.get("view"))).toBe("workflows");
});
