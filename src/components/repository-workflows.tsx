"use client";

import { ArrowDown, ArrowRight, ExternalLink } from "lucide-react";
import { useState } from "react";
import type { Guide } from "@/lib/guide-model";
import { sourceUrl } from "@/lib/guide-model";
import { ArchitectureDocument } from "./architecture-document";
import { WorkflowJobs } from "./workflow-diagram";
import "./workflow.css";

type Evidence = { path: string; line?: number | null };
type Trail = NonNullable<Guide["repoTrail"]>;
type ProjectFlow = NonNullable<
  NonNullable<Guide["project"]>["workflows"]
>[number];
type FlowChoice =
  | { type: "authored"; item: ProjectFlow }
  | { type: "annotation"; item: Trail["annotations"][number] }
  | { type: "connection"; item: Trail["connections"][number] };

function Source({
  repoUrl,
  evidence,
  label,
}: {
  repoUrl: string;
  evidence: Evidence;
  label?: string;
}) {
  return (
    <a
      className="wf-source"
      href={sourceUrl(repoUrl, evidence.path, evidence.line)}
      target="_blank"
      rel="noreferrer"
    >
      <span>
        {label ?? evidence.path + (evidence.line ? `#L${evidence.line}` : "")}
      </span>
      <ExternalLink aria-hidden="true" size={12} />
    </a>
  );
}

function moduleName(trail: Trail | null, id: string) {
  return trail?.modules.find((module) => module.id === id)?.label || id;
}

function flowTitle(choice: FlowChoice, trail: Trail | null) {
  if (choice.type === "authored") return choice.item.title;
  if (choice.type === "annotation") return choice.item.label;
  return (
    moduleName(trail, choice.item.from) +
    " → " +
    moduleName(trail, choice.item.to) +
    " · " +
    choice.item.kind
  );
}

function ProjectDiagram({
  choice,
  repoUrl,
  trail,
}: {
  choice: FlowChoice;
  repoUrl: string;
  trail: Trail | null;
}) {
  const title = flowTitle(choice, trail);
  if (choice.type === "authored") {
    const { steps } = choice.item;
    return (
      <section className="wf-figure" aria-label={title}>
        <div className="wf-caption">
          <h3>{title}</h3>
          <span>{steps.length} 個步驟</span>
        </div>
        <div className="wf-canvas wf-step-canvas">
          <ol
            className={steps.length <= 4 ? "wf-steps wf-short" : "wf-steps"}
            aria-label="流程步驟"
          >
            {steps.map((step, index) => (
              <li
                key={JSON.stringify([step.path, step.line, step.label, index])}
              >
                <div className="wf-step">
                  <span className="wf-number" aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="wf-step-text">
                    <strong>{step.label}</strong>
                    <Source repoUrl={repoUrl} evidence={step} />
                  </div>
                </div>
                {index < steps.length - 1 && (
                  <ArrowDown size={19} className="wf-next" aria-hidden="true" />
                )}
              </li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  const relation = choice.item;
  const annotation = choice.type === "annotation" ? choice.item : null;
  return (
    <section className="wf-figure" aria-label={title}>
      <div className="wf-caption">
        <h3>{annotation ? title : "跨模組關係"}</h3>
        <span>{annotation ? "RepoTrail 註解" : "RepoTrail 靜態索引"}</span>
      </div>
      <figure
        className="wf-canvas wf-relation"
        aria-label={`${relation.from} → ${relation.to}`}
      >
        <div className="wf-module">
          <strong>{moduleName(trail, relation.from)}</strong>
          <code>{relation.from}</code>
        </div>
        <div className="wf-direction">
          <span>{relation.kind}</span>
          <ArrowRight size={24} aria-hidden="true" />
        </div>
        <div className="wf-module">
          <strong>{moduleName(trail, relation.to)}</strong>
          <code>{relation.to}</code>
        </div>
      </figure>
      <div className="wf-evidence">
        <span>
          {annotation
            ? annotation.state === "current"
              ? "來源已核對"
              : `待複查 · ${annotation.reason}`
            : choice.type === "connection" &&
              `索引記錄 ${choice.item.count} 次`}
        </span>
        {relation.evidence ? (
          <Source repoUrl={repoUrl} evidence={relation.evidence} />
        ) : (
          <Source
            repoUrl={repoUrl}
            evidence={{ path: ".repotrail/workflow.json" }}
            label="查看 RepoTrail 快照"
          />
        )}
      </div>
    </section>
  );
}

function ProjectViews({ guide, repoUrl }: { guide: Guide; repoUrl: string }) {
  const trail = guide.repoTrail;
  const [chosen, choose] = useState("");
  const annotations = [...(trail?.annotations ?? [])].sort(
    (left, right) =>
      Number(left.state !== "current") - Number(right.state !== "current"),
  );
  const groups: {
    label: string;
    options: { id: string; choice: FlowChoice }[];
  }[] = [
    {
      label: "專案定義",
      options: (guide.project?.workflows ?? []).map((item) => ({
        id: `flow:${item.id}`,
        choice: { type: "authored", item },
      })),
    },
    {
      label: "RepoTrail 流程註解",
      options: annotations.map((item, i) => ({
        id: `annotation:${i}`,
        choice: { type: "annotation", item },
      })),
    },
    {
      label: "RepoTrail 靜態關係",
      options: (trail?.connections ?? []).map((item, i) => ({
        id: `connection:${i}`,
        choice: { type: "connection", item },
      })),
    },
  ];
  const options = groups.flatMap((group) => group.options);
  const active = options.find((option) => option.id === chosen) ?? options[0];
  return (
    <>
      {options.length > 1 && (
        <label className="wf-select">
          <span>選擇專案流程</span>
          <select
            value={active.id}
            onChange={(event) => choose(event.target.value)}
          >
            {groups
              .filter((group) => group.options.length)
              .map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.options.map(({ id, choice }) => (
                    <option value={id} key={id}>
                      {flowTitle(choice, trail)}
                    </option>
                  ))}
                </optgroup>
              ))}
          </select>
        </label>
      )}
      {active ? (
        <ProjectDiagram
          choice={active.choice}
          trail={trail}
          repoUrl={repoUrl}
        />
      ) : (
        <p className="wf-empty">
          {trail
            ? "這份 RepoTrail 快照沒有可繪製的流程註解或跨模組關係。"
            : "這個專案尚未提供流程步驟或 RepoTrail 快照。"}
        </p>
      )}
      {guide.architecture && (
        <ArchitectureDocument
          document={guide.architecture}
          repoUrl={repoUrl}
          open={
            !guide.project?.workflows?.length &&
            !trail?.annotations.length &&
            !trail?.connections.some((connection) => connection.evidence)
          }
        />
      )}
      {trail && (
        <details className="wf-details">
          <summary>RepoTrail 快照與模組</summary>
          <p>
            <code>{trail.snapshotId.slice(0, 12)}</code>
            {trail.partial && " · 部分索引"}
          </p>
          <p>
            模組 {trail.modules.length} / {trail.totals.modules} · 註解{" "}
            {trail.annotations.length} / {trail.totals.annotations} · 關係{" "}
            {trail.connections.length} / {trail.totals.connections}
          </p>
          {trail.modules.length > 0 && (
            <ul>
              {trail.modules.map((module) => (
                <li key={module.id}>
                  {module.label} <code>{module.id}</code>
                </li>
              ))}
            </ul>
          )}
        </details>
      )}
    </>
  );
}

function ActionsView({ guide, repoUrl }: { guide: Guide; repoUrl: string }) {
  const [path, choose] = useState("");
  const active =
    guide.actions.find((action) => action.path === path) ?? guide.actions[0];
  if (!active)
    return (
      <p className="wf-empty">這個專案未取得 GitHub Actions workflow 定義。</p>
    );
  return (
    <>
      {guide.actions.length > 1 && (
        <label className="wf-select">
          <span>選擇 GitHub Actions workflow</span>
          <select
            value={active.path}
            onChange={(event) => choose(event.target.value)}
          >
            {guide.actions.map((action) => (
              <option key={action.path} value={action.path}>
                {action.name} · {action.path.split("/").pop()}
              </option>
            ))}
          </select>
        </label>
      )}
      <section className="wf-figure" aria-label={active.name}>
        <div className="wf-caption">
          <h3>{active.name}</h3>
          <Source
            repoUrl={repoUrl}
            evidence={{ path: active.path }}
            label="查看 YAML"
          />
        </div>
        {active.error ? (
          <p className="wf-empty">{active.error}</p>
        ) : (
          <>
            {active.events.length > 0 && (
              <div className="wf-events">
                <span>觸發事件</span>
                {active.events.map((name) => (
                  <code key={name}>{name}</code>
                ))}
              </div>
            )}
            <WorkflowJobs key={active.path} jobs={active.jobs} />
          </>
        )}
      </section>
      {guide.actionCount > guide.actions.length && (
        <p className="wf-note">
          顯示 {guide.actions.length} / {guide.actionCount} 份 workflow。
        </p>
      )}
    </>
  );
}

export function RepositoryWorkflows({
  guide,
  repoUrl,
  view = "project",
}: {
  guide: Guide;
  repoUrl: string;
  view?: "project" | "actions";
}) {
  return (
    <div className="wf-panel">
      {view === "project" ? (
        <ProjectViews guide={guide} repoUrl={repoUrl} />
      ) : (
        <ActionsView guide={guide} repoUrl={repoUrl} />
      )}
      {guide.errors.length > 0 && (
        <details className="wf-details">
          <summary>資料讀取訊息（{guide.errors.length}）</summary>
          <ul>
            {guide.errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
