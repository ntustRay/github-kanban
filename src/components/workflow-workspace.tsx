"use client";

import { GitBranch, RefreshCw, Workflow } from "lucide-react";
import { useMemo, useState } from "react";
import { type Card, unmaintainedTag } from "@/lib/model";
import { useRepositoryDocuments } from "@/lib/use-repository-documents";
import { RepositoryWorkflows } from "./repository-workflows";
import "./workflow-workspace.css";

type Props = {
  cards: Card[];
  selectedRepo: string | null;
  onSelectRepo: (fullName: string) => void;
  demo: boolean;
  loading: boolean;
  error: string;
};

function defaultRepository(cards: Card[]) {
  return (
    cards.find(
      (card) => card.fullName.toLowerCase() === "ntustray/github-kanban",
    ) ??
    cards.find((card) => card.name.toLowerCase() === "github-kanban") ??
    cards.find(
      (card) =>
        card.status !== "archive" &&
        card.status !== "legacy" &&
        !card.tags.includes(unmaintainedTag),
    ) ??
    cards[0]
  );
}

export function WorkflowWorkspace({
  cards,
  selectedRepo,
  onSelectRepo,
  demo,
  loading,
  error,
}: Props) {
  const options = useMemo(
    () => [...cards].sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [cards],
  );
  const card =
    selectedRepo === null
      ? defaultRepository(options)
      : options.find(
          (item) => item.fullName.toLowerCase() === selectedRepo.toLowerCase(),
        );
  const repository = useRepositoryDocuments(card ?? null, demo);
  const [view, setView] = useState<"project" | "actions">("project");
  const loadingList = loading && options.length === 0;
  const missing = !card && selectedRepo !== null && !loadingList;

  return (
    <section
      className="workflow-workspace"
      aria-labelledby="workflow-workspace-title"
    >
      <header className="workflow-workspace-header">
        <h1 id="workflow-workspace-title">專案流程</h1>
        {!demo && card && (
          <button
            type="button"
            className="mc-button secondary"
            onClick={repository.reload}
            disabled={repository.loading}
          >
            <RefreshCw
              size={16}
              aria-hidden="true"
              className={repository.loading ? "spin" : undefined}
            />
            重新讀取
          </button>
        )}
      </header>
      <div className="workflow-workspace-sheet">
        <div className="workflow-workspace-toolbar">
          <label className="workflow-workspace-picker">
            <span>GitHub 專案</span>
            <select
              value={card?.fullName ?? ""}
              disabled={!options.length}
              onChange={(event) => onSelectRepo(event.target.value)}
            >
              {!card && (
                <option value="" disabled>
                  {loadingList ? "載入中…" : "選擇專案"}
                </option>
              )}
              {options.map((item) => (
                <option key={item.repoId} value={item.fullName}>
                  {item.fullName}
                </option>
              ))}
            </select>
          </label>
          {card && (
            <fieldset
              className="workflow-workspace-switch"
              aria-label="流程類型"
            >
              <button
                type="button"
                aria-pressed={view === "project"}
                onClick={() => setView("project")}
              >
                <GitBranch size={16} aria-hidden="true" />
                程式流程
              </button>
              <button
                type="button"
                aria-pressed={view === "actions"}
                onClick={() => setView("actions")}
              >
                <Workflow size={16} aria-hidden="true" />
                GitHub Actions
              </button>
            </fieldset>
          )}
        </div>
        {error && (
          <p className="workflow-workspace-message" role="alert">
            {error}
          </p>
        )}
        {loadingList ? (
          <p className="workflow-workspace-message" role="status">
            正在載入專案清單…
          </p>
        ) : !card ? (
          !error && (
            <p className="workflow-workspace-message" role="status">
              {missing
                ? "找不到這個專案，請確認名稱與存取權限，或從清單選擇其他專案。"
                : "目前沒有可顯示的專案。請先到看板同步 GitHub。"}
            </p>
          )
        ) : repository.loading ? (
          <p className="workflow-workspace-message" role="status">
            正在讀取專案流程…
          </p>
        ) : repository.error ? (
          <p className="workflow-workspace-message" role="alert">
            {repository.error}
          </p>
        ) : (
          <RepositoryWorkflows
            key={card.repoId}
            guide={repository.guide}
            repoUrl={card.url}
            view={view}
          />
        )}
      </div>
    </section>
  );
}
