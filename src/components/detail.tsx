"use client";
import {
  Check,
  ExternalLink,
  FileText,
  GitBranch,
  Lock,
  RefreshCw,
  Route,
  Save,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  type Card,
  type CardChanges,
  documentTabName,
  hasNpmTag,
  labels,
  maxTags,
  npmPackagesSchema,
  npmTag,
  priorities,
  priorityLabels,
  type Status,
  statuses,
  tagsSchema,
} from "@/lib/model";
import { useRepositoryDocuments } from "@/lib/use-repository-documents";
import { MaintenanceTagCheckbox } from "./maintenance-tag-checkbox";
import { ProjectGuide } from "./project-guide";
import { RepositoryWorkflows } from "./repository-workflows";

const cardViews = [
  { id: "flow", label: "專案流程", Icon: Route },
  { id: "actions", label: "GitHub Actions", Icon: GitBranch },
  { id: "details", label: "專案資料", Icon: FileText },
] as const;
type CardView = (typeof cardViews)[number]["id"];

export function Detail({
  card,
  focusPackages = false,
  demo,
  saving,
  onClose,
  onSave,
}: {
  card: Card;
  focusPackages?: boolean;
  demo: boolean;
  saving: boolean;
  onClose: () => void;
  onSave: (changes: CardChanges) => Promise<Card>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const packageInput = useRef<HTMLInputElement>(null);
  const {
    documents,
    guide,
    loading,
    error: loadError,
    reload,
  } = useRepositoryDocuments(card, demo);
  const [view, setView] = useState<CardView>(focusPackages ? "details" : "flow");
  const [error, setError] = useState("");
  const [selectedTab, setSelectedTab] = useState<string | null>(null);
  const [notes, setNotes] = useState(card.notes);
  const [status, setStatus] = useState<Status>(card.status);
  const [priority, setPriority] = useState(card.priority);
  const [tagText, setTagText] = useState(card.tags.join(", "));
  const [packageText, setPackageText] = useState(card.npmPackages?.join(", ") ?? "");
  const [version, setVersion] = useState(card.version);
  const [saved, setSaved] = useState(false);
  const tags = tagText
    .split(/[,，、]/u)
    .map((tag) => tag.trim())
    .filter(Boolean);
  const dirty =
    packageText !== (card.npmPackages?.join(", ") ?? "") ||
    notes !== card.notes ||
    status !== card.status ||
    priority !== card.priority ||
    tagText !== card.tags.join(", ");
  function close() {
    if (!saving && (!dirty || window.confirm("尚有未儲存的修改，確定關閉？")))
      onClose();
  }
  useEffect(() => {
    dialog.current?.showModal();
    if (focusPackages) packageInput.current?.focus();
    return () => dialog.current?.close();
  }, [focusPackages]);
  const projectError = guide.errors.find((error) =>
    error.startsWith("project.json "),
  );
  const hasProject = Boolean(guide.project || projectError);
  const tabs = [
    ...(hasProject ? ["專案指南"] : []),
    "TODO.md",
    "README.md",
    "AGENTS.md",
  ];
  const tab =
    selectedTab && tabs.includes(selectedTab)
      ? selectedTab
      : hasProject
        ? "專案指南"
        : documentTabName(documents, null);
  const active = documents.find((d) => d.name === tab);
  async function save() {
    setSaved(false);
    setError("");
    if (version !== card.version) {
      setError("其他視窗或 Agent 已更新此卡片，請重新開啟卡片後再儲存");
      return;
    }
    const parsedTags = tagsSchema.safeParse(tags);
    if (!parsedTags.success) {
      setError(parsedTags.error.issues[0]?.message ?? "請檢查標籤內容");
      return;
    }
    const packages = npmPackagesSchema.safeParse(
      packageText.split(/[,，、\s]+/u).filter(Boolean),
    );
    if (!packages.success) {
      setError("請用逗號分隔最多 20 個有效的 npm 套件名稱，例如 @scope/name");
      return;
    }
    try {
      const updated = await onSave({
        status,
        notes,
        priority,
        tags: parsedTags.data,
        npmPackages: packages.data,
      });
      setTagText(updated.tags.join(", "));
      setPackageText(updated.npmPackages?.join(", ") ?? "");
      setVersion(updated.version);
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "儲存失敗");
    }
  }
  return (
    <dialog
      className="mc-dialog detail-dialog"
      ref={dialog}
      aria-labelledby="detail-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="detail-top">
        <div>
          <span className="card-owner">
            {card.fullName}
            {card.isPrivate ? <Lock size={13} /> : null}
          </span>
          <h1 id="detail-title">{card.name}</h1>
          <p>{card.description}</p>
        </div>
        <button
          type="button"
          className="mc-icon-button icon-button"
          aria-label="關閉卡片"
          onClick={close}
          disabled={saving}
        >
          <X size={21} />
        </button>
      </div>
      <div className="detail-links">
        <a href={card.url} target="_blank" rel="noreferrer">
          GitHub <ExternalLink size={13} />
        </a>
        {card.homepage && /^https?:\/\//.test(card.homepage) ? (
          <a href={card.homepage} target="_blank" rel="noreferrer">
            專案網站 <ExternalLink size={13} />
          </a>
        ) : null}
        <span>
          <Lock size={12} /> Repo 文件唯讀
        </span>
      </div>
      <div className="card-view-bar">
        <div className="card-view-tabs" role="tablist" aria-label="專案檢視">
          {cardViews.map(({ id: item, label, Icon }, index) => (
            <button
              key={item}
              type="button"
              role="tab"
              id={`card-tab-${item}`}
              aria-selected={view === item}
              aria-controls={`card-panel-${item}`}
              tabIndex={view === item ? 0 : -1}
              onClick={() => setView(item)}
              onKeyDown={(event) => {
                let next: typeof view;
                switch (event.key) {
                  case "ArrowLeft":
                    next =
                      cardViews[
                        (index + cardViews.length - 1) % cardViews.length
                      ].id;
                    break;
                  case "ArrowRight":
                    next = cardViews[(index + 1) % cardViews.length].id;
                    break;
                  case "Home":
                    next = "flow";
                    break;
                  case "End":
                    next = "details";
                    break;
                  default:
                    return;
                }
                event.preventDefault();
                setView(next);
                document.getElementById(`card-tab-${next}`)?.focus();
              }}
            >
              <Icon size={17} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="mc-button text-button"
          aria-label="重新讀取"
          onClick={reload}
          disabled={loading || demo}
        >
          <RefreshCw size={14} aria-hidden="true" /> <span>重新讀取</span>
        </button>
      </div>
      {loadError && (
        <p role="alert" className="card-load-error">
          {loadError}
        </p>
      )}
      {(["flow", "actions"] as const).map((item) => (
        <div
          key={item}
          role="tabpanel"
          id={`card-panel-${item}`}
          aria-labelledby={`card-tab-${item}`}
          hidden={view !== item}
        >
          {loading ? (
            <div className="document-loading" role="status">
              <RefreshCw className="spin" size={19} />
              正在讀取流程…
            </div>
          ) : (
            !loadError && (
              <RepositoryWorkflows
                view={item === "flow" ? "project" : "actions"}
                guide={guide}
                repoUrl={card.url}
              />
            )
          )}
        </div>
      ))}
      <div
        role="tabpanel"
        className="detail-body"
        id="card-panel-details"
        aria-labelledby="card-tab-details"
        hidden={view !== "details"}
      >
        <section className="documents">
          <div className="section-heading">
            <h2>
              <FileText size={17} />
              Repo 文件
            </h2>
          </div>
          <div className="document-tabs" role="tablist" aria-label="Repo 文件">
            {tabs.map((name) => (
              <button
                className="mc-button"
                type="button"
                key={name}
                role="tab"
                id={`tab-${name}`}
                aria-selected={tab === name}
                aria-controls="document-panel"
                onClick={() => setSelectedTab(name)}
              >
                {name}
                {documents.some(
                  (d) => d.name === name && d.content !== null,
                ) ? (
                  <span className="blue-dot" />
                ) : null}
              </button>
            ))}
          </div>
          <div
            className="document-content"
            id="document-panel"
            role="tabpanel"
            aria-labelledby={`tab-${tab}`}
          >
            {loading ? (
              <div className="document-loading" role="status">
                <span className="spin">
                  <RefreshCw size={19} />
                </span>
                正在讀取文件…
              </div>
            ) : tab === "專案指南" ? (
              guide.project ? (
                <ProjectGuide project={guide.project} repoUrl={card.url} />
              ) : (
                <p className="markdown" role="alert">
                  {projectError}
                </p>
              )
            ) : active?.content !== null && active?.content !== undefined ? (
              <>
                <div className="document-path">{active.path}</div>
                <div className="markdown">
                  <Markdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      img: ({ alt }) => (
                        <span className="image-placeholder">
                          [圖片：{alt || "至 GitHub 檢視"}]
                        </span>
                      ),
                      a: ({ href, children }) => (
                        <a
                          href={href?.startsWith("https://") ? href : card.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {children}
                        </a>
                      ),
                    }}
                  >
                    {active.content}
                  </Markdown>
                </div>
              </>
            ) : (
              <div className="document-missing">
                <FileText size={25} />
                <strong>{active?.error ?? "找不到此文件"}</strong>
                <p>搜尋 repo 根目錄、docs 與 .github，支援檔名大小寫。</p>
                <a href={card.url} target="_blank" rel="noreferrer">
                  在 GitHub 檢查 <ExternalLink size={12} />
                </a>
              </div>
            )}
          </div>
        </section>
        <aside className="detail-notes">
          <h2>看板資料</h2>
          <label htmlFor="repo-status">狀態</label>
          <select
            className="mc-field"
            id="repo-status"
            value={status}
            disabled={saving}
            onChange={(e) => {
              const next = statuses.find((s) => s === e.target.value);
              if (next) setStatus(next);
              setSaved(false);
            }}
          >
            {statuses.map((s) => (
              <option key={s} value={s}>
                {labels[s]}
              </option>
            ))}
          </select>
          <p className="classification">{card.reason}</p>
          <label htmlFor="repo-priority">優先級</label>
          <select
            className="mc-field"
            id="repo-priority"
            value={priority ?? ""}
            disabled={saving}
            onChange={(e) => {
              setPriority(priorities.find((p) => p === e.target.value) ?? null);
              setSaved(false);
            }}
          >
            <option value="">未設定</option>
            {priorities.map((p) => (
              <option key={p} value={p}>
                {priorityLabels[p]}
              </option>
            ))}
          </select>
          <label className="detail-tags-label" htmlFor="repo-tags">
            標籤
          </label>
          <input
            className="mc-field"
            id="repo-tags"
            aria-describedby="repo-tags-help"
            value={tagText}
            disabled={saving}
            onChange={(e) => {
              setTagText(e.target.value);
              setSaved(false);
            }}
            placeholder="面試作品, 視覺化"
          />
          <p className="detail-tags-help" id="repo-tags-help">
            用逗號分隔，最多 {maxTags} 個標籤。
          </p>
          <MaintenanceTagCheckbox
            tag={npmTag}
            tags={tags}
            disabled={saving}
            onChange={(next) => {
              setTagText(next.join(", "));
              setSaved(false);
            }}
          />
          {(hasNpmTag(tags) || packageText) && <>
            <label htmlFor="npm-packages">npm 套件名稱</label>
            <input ref={packageInput} className="mc-field" id="npm-packages" value={packageText}
              aria-describedby="npm-help" disabled={saving}
              placeholder="@scope/core, @scope/cli"
              onChange={(e) => {
                setPackageText(e.target.value);
                setSaved(false);
              }}/>
            <p id="npm-help" className="detail-tags-help">
              用逗號分隔。取消勾選會保留名稱，清空欄位可移除。點選查版本才會向 npm 查詢。
            </p>
          </>}
          <MaintenanceTagCheckbox
            tags={tags}
            disabled={saving}
            onChange={(next) => {
              setTagText(next.join(", "));
              setSaved(false);
            }}
          />
          <label htmlFor="repo-notes">備註</label>
          <textarea
            className="mc-field"
            id="repo-notes"
            rows={12}
            maxLength={20000}
            value={notes}
            disabled={saving}
            onChange={(e) => {
              setNotes(e.target.value);
              setSaved(false);
            }}
            placeholder="記下下一步、驗證結果，或給 Agent 的交接事項…"
          />
          <div className="notes-meta">
            <span>支援純文字與 Markdown</span>
            <span>{notes.length}/20000</span>
          </div>
          <p className="small">這些修改只儲存於看板，不會更動 repo。</p>
          {error ? (
            <p className="error" role="alert">
              {error}
            </p>
          ) : null}
          <button
            type="button"
            className="mc-button primary"
            disabled={saving || !dirty}
            onClick={save}
          >
            {saving ? (
              <span className="spin">
                <RefreshCw size={16} />
              </span>
            ) : (
              <Save size={16} />
            )}{" "}
            {saving ? "儲存中…" : "儲存修改"}
          </button>
          {saved ? (
            <p className="saved" role="status">
              <Check size={14} />
              已儲存
            </p>
          ) : null}
          <span className="version">
            版本 {card.version} ·{" "}
            {new Date(card.updatedAt).toLocaleDateString("zh-TW")}
          </span>
        </aside>
      </div>
    </dialog>
  );
}
