import type { Guide } from "@/lib/guide-model";
import { sourceUrl } from "@/lib/guide-model";

export function RepositoryWorkflows({
  guide,
  repoUrl,
}: {
  guide: Guide;
  repoUrl: string;
}) {
  const trail = guide.repoTrail;
  const source = (e: { path: string; line: number | null }) => (
    <a
      href={sourceUrl(repoUrl, e.path, e.line)}
      target="_blank"
      rel="noreferrer"
    >
      {e.path}
      {e.line ? "#" + e.line : ""}
    </a>
  );
  return (
    <div className="markdown project-guide">
      {guide.errors
        .filter((error) => !error.startsWith("project.json "))
        .map((error) => (
          <p key={error} role="alert">
            {error}
          </p>
        ))}
      <h3>RepoTrail 程式流程</h3>
      {trail ? (
        <>
          <p>
            快照 <code>{trail.snapshotId.slice(0, 12)}</code> ·{" "}
            {trail.modules.length} / {trail.totals.modules} 個模組
            {trail.partial && " · 部分索引"}
          </p>
          <details>
            <summary>模組清單</summary>
            <ul>
              {trail.modules.map((module) => (
                <li key={module.id}>
                  {module.label} <code>{module.id}</code>
                </li>
              ))}
            </ul>
          </details>
          <h4>
            流程註解（{trail.annotations.length} / {trail.totals.annotations}）
          </h4>
          {trail.annotations.length ? (
            <ul>
              {trail.annotations.map((a) => (
                <li
                  key={[
                    a.label,
                    a.from,
                    a.to,
                    a.evidence.path,
                    a.evidence.line,
                  ].join("|")}
                >
                  <strong>{a.label}</strong> ·{" "}
                  {a.state === "current"
                    ? "來源已核對"
                    : "待複查 · " + a.reason}
                  <div>
                    {a.from} → {a.to} · {source(a.evidence)}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p>這份快照尚無流程註解。</p>
          )}
          <details>
            <summary>
              跨模組關係（{trail.connections.length} /{" "}
              {trail.totals.connections}）
            </summary>
            <ul>
              {trail.connections.map((c) => (
                <li key={[c.from, c.to, c.kind].join("|")}>
                  {c.from} → {c.to} · {c.kind} × {c.count}
                  {c.evidence && <div>{source(c.evidence)}</div>}
                </li>
              ))}
            </ul>
          </details>
        </>
      ) : (
        <p>未取得 RepoTrail 流程快照。</p>
      )}
      <h3>GitHub Actions</h3>
      {guide.actionCount > guide.actions.length && (
        <p>
          顯示 {guide.actions.length} / {guide.actionCount} 份 workflow。
        </p>
      )}
      {guide.actions.length ? (
        guide.actions.map((a) => (
          <div key={a.path}>
            <a
              href={sourceUrl(repoUrl, a.path)}
              target="_blank"
              rel="noreferrer"
            >
              <strong>{a.name}</strong>
            </a>
            {a.error ? (
              <p>{a.error}</p>
            ) : (
              <>
                <div>觸發事件 · {a.events.join("、")}</div>
                <ul>
                  {a.jobs.map((j) => (
                    <li key={j.id}>
                      <code>{j.id}</code>
                      {j.needs.length > 0 && " · 等待 " + j.needs.join("、")}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        ))
      ) : (
        <p>未取得 workflow 定義。</p>
      )}
    </div>
  );
}
