export type WorkspaceView = "board" | "workflows" | "agents";

export function workspaceView(value: string | null): WorkspaceView {
  return value === "workflows" || value === "agents" ? value : "board";
}

export function workspaceHref(
  pathname: string,
  view: WorkspaceView,
  repo?: string | null,
): string {
  if (view === "board") return pathname;
  const query = new URLSearchParams({ view });
  if (view === "workflows" && repo) query.set("repo", repo);
  return `${pathname}?${query}`;
}
