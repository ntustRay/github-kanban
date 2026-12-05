import { useId, useState } from "react";
import type { ActionWorkflow } from "@/lib/guide-model";

type Job = ActionWorkflow["jobs"][number];
const cardWidth = 148;
const cardHeight = 42;
const columnGap = 18;
const rowGap = 45;
const inset = 27;

function jobLayout(jobs: Job[]) {
  const byId = new Map(jobs.map((job) => [job.id, job]));
  const pending = new Map<string, number>();
  const children = new Map<string, string[]>();
  const depths = new Map<string, number>();
  const queue: string[] = [];
  for (const job of jobs) {
    const parents = new Set(job.needs);
    pending.set(job.id, parents.size);
    if (!parents.size) {
      queue.push(job.id);
      depths.set(job.id, 0);
    }
    for (const parent of parents) {
      const next = children.get(parent) ?? [];
      next.push(job.id);
      children.set(parent, next);
    }
  }

  // Only place a job once every declared prerequisite has a known position.
  const levels = new Map<string, number>();
  for (const id of queue) {
    const depth = depths.get(id) ?? 0;
    levels.set(id, depth);
    for (const child of children.get(id) ?? []) {
      const count = (pending.get(child) ?? 1) - 1;
      pending.set(child, count);
      depths.set(child, Math.max(depths.get(child) ?? 0, depth + 1));
      if (!count) queue.push(child);
    }
  }

  const rows: Job[][] = [];
  for (const job of jobs) {
    const level = levels.get(job.id);
    if (level === undefined) continue;
    rows[level] ??= [];
    rows[level].push(job);
  }
  const columns = Math.max(1, ...rows.map((row) => row.length));
  const width = inset * 2 + columns * cardWidth + (columns - 1) * columnGap;
  const height = rows.length
    ? inset * 2 + rows.length * cardHeight + (rows.length - 1) * rowGap
    : 0;
  const nodes = rows.flatMap((row, level) =>
    row.map((job, column) => ({
      job,
      level,
      x:
        (width - (row.length * cardWidth + (row.length - 1) * columnGap)) / 2 +
        column * (cardWidth + columnGap),
      y: inset + level * (cardHeight + rowGap),
    })),
  );
  const positions = new Map(nodes.map((node) => [node.job.id, node]));
  const edges = nodes.flatMap((node) =>
    [...new Set(node.job.needs)].flatMap((parent) => {
      const start = positions.get(parent);
      if (!start) return [];
      const x = start.x + cardWidth / 2;
      const y = start.y + cardHeight;
      const endX = node.x + cardWidth / 2;
      const endY = node.y - 3;
      const mid = (y + endY) / 2;
      // Route a dependency that skips levels outside the intermediate job cards.
      const path =
        node.level - start.level > 1
          ? [
              "M",
              x,
              y,
              "V",
              y + 12,
              "H",
              width - 10,
              "V",
              endY - 12,
              "H",
              endX,
              "V",
              endY,
            ].join(" ")
          : ["M", x, y, "C", x, mid, endX, mid, endX, endY].join(" ");
      return [{ from: parent, to: node.job.id, path }];
    }),
  );
  const unresolved = jobs.filter((job) => !positions.has(job.id));
  return { byId, nodes, edges, unresolved, width, height };
}

export function WorkflowJobs({ jobs }: { jobs: Job[] }) {
  const marker = `wf-arrow-${useId().replace(/[^a-z0-9_-]/gi, "")}`;
  const layout = jobLayout(jobs);
  const [selection, select] = useState<string | null>(null);
  const selected =
    (selection && layout.byId.get(selection)) || layout.nodes[0]?.job;
  if (!jobs.length)
    return <p className="wf-empty">這份 workflow 沒有可顯示的 job。</p>;
  return (
    <>
      {layout.nodes.length > 0 && (
        <>
          <figure className="wf-canvas wf-job-scroll" aria-label="Job 相依圖">
            <div
              className="wf-job-graph"
              style={{ width: layout.width, height: layout.height }}
            >
              <svg
                width={layout.width}
                height={layout.height}
                aria-hidden="true"
                className="wf-wires"
              >
                <defs>
                  <marker
                    id={marker}
                    markerWidth="6"
                    markerHeight="6"
                    refX="5"
                    refY="3"
                    orient="auto"
                  >
                    <path d="M0 0 L6 3 L0 6 Z" fill="var(--muted)" />
                  </marker>
                  <marker
                    id={`${marker}-active`}
                    markerWidth="6"
                    markerHeight="6"
                    refX="5"
                    refY="3"
                    orient="auto"
                  >
                    <path d="M0 0 L6 3 L0 6 Z" fill="var(--blue)" />
                  </marker>
                </defs>
                {layout.edges.map((edge) => {
                  const active =
                    edge.from === selected?.id || edge.to === selected?.id;
                  return (
                    <path
                      key={JSON.stringify([edge.from, edge.to])}
                      data-from={edge.from}
                      data-to={edge.to}
                      d={edge.path}
                      fill="none"
                      stroke={active ? "var(--blue)" : "var(--muted)"}
                      strokeWidth={active ? 2 : 1.5}
                      markerEnd={`url(#${marker}${active ? "-active" : ""})`}
                    />
                  );
                })}
              </svg>
              {layout.nodes.map(({ job, x, y }) => (
                <button
                  key={job.id}
                  type="button"
                  className="wf-job"
                  aria-pressed={selected?.id === job.id}
                  style={{
                    left: x,
                    top: y,
                    width: cardWidth,
                    height: cardHeight,
                  }}
                  title={job.id}
                  onClick={() => select(job.id)}
                >
                  {job.id}
                </button>
              ))}
            </div>
          </figure>
          {selected && (
            <p className="wf-job-info" aria-live="polite">
              <strong>{selected.id}</strong>
              {selected.needs.length
                ? ` 等待 ${selected.needs.join("、")}`
                : " 沒有前置 job。"}
            </p>
          )}
        </>
      )}
      {layout.unresolved.length > 0 && (
        <div className="wf-note">
          <strong>無法排列的 job</strong>
          <p>請檢查 YAML 中的 needs 是否指向既有 job，以及是否有循環相依。</p>
          <ul>
            {layout.unresolved.map((job) => (
              <li key={job.id}>
                {job.id} · 等待 {job.needs.join("、")}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
