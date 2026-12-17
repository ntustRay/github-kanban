"use client";
import {
  type CollisionDetection,
  closestCenter,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ChevronDown,
  ChevronRight,
  Flag,
  GripVertical,
  Lock,
  MessageSquare,
} from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { compareCards, placeCard } from "@/lib/card-order";
import {
  type Card,
  type CardChanges,
  descriptions,
  hasNpmTag,
  labels,
  npmTag,
  priorities,
  priorityLabels,
  type Status,
  statuses,
  unmaintainedTag,
} from "@/lib/model";
import { Github } from "./github-icon";
import { MaintenanceTagCheckbox } from "./maintenance-tag-checkbox";
import { NpmPackage } from "./npm-package";

type Props = {
  cards: Card[];
  visibleIds: Set<string>;
  pending: Set<string>;
  disabled: boolean;
  collapsedColumns: ReadonlySet<Status>;
  collapsedCards: ReadonlySet<string>;
  onToggleColumn: (status: Status) => void;
  onToggleCard: (id: string) => void;
  onOpen: (id: string, focusPackages?: boolean) => void;
  onSave: (card: Card, changes: CardChanges) => Promise<Card>;
};
function PriorityBadge({ priority }: { priority: Card["priority"] }) {
  if (!priority) return null;
  return (
    <span className="card-priority" data-priority={priority}>
      {priorityLabels[priority]}
    </span>
  );
}

function CardContent({ card, onOpen }: { card: Card; onOpen?: () => void }) {
  // The drag preview has no toggle, so it shows all tags.
  const tags = onOpen
    ? card.tags.filter((tag) => tag !== unmaintainedTag && tag !== npmTag)
    : card.tags;
  return (
    <button
      type="button"
      className="mc-button card-open"
      onClick={onOpen}
      tabIndex={onOpen ? 0 : -1}
      aria-label={`開啟 ${card.fullName}`}
    >
      <span className="card-owner">
        {card.fullName.split("/")[0]}
        {card.isPrivate ? (
          <Lock size={12} aria-label="Private" />
        ) : (
          <Github size={13} />
        )}
      </span>
      <span className="card-description">
        {card.description || "尚未提供 repo 描述"}
      </span>
      {tags.length > 0 ? (
        <span className="card-tags">
          {tags.slice(0, 3).map((tag) => (
            <span className="card-tag" key={tag}>
              {tag}
            </span>
          ))}
          {tags.length > 3 ? (
            <span className="card-tag" title={tags.slice(3).join("、")}>
              +{tags.length - 3}
            </span>
          ) : null}
        </span>
      ) : null}
      {card.notes ? (
        <span className="card-note">
          <MessageSquare size={13} />
          <span>{card.notes}</span>
        </span>
      ) : null}
      <span className="card-meta">
        <span>
          <i />
          {card.language ?? "未分類"}
        </span>
        <span className="card-source">
          {card.source === "auto" ? "建議分類" : "已整理"}
        </span>
      </span>
      <span className="card-details-label">查看詳情</span>
    </button>
  );
}
function SortableCard({
  card,
  pending,
  disabled,
  collapsed,
  reducedMotion,
  onOpen,
  onEditPackages,
  onPriorityChange,
  onTagsChange,
  onStatusChange,
  onToggle,
}: {
  card: Card;
  pending: boolean;
  disabled: boolean;
  collapsed: boolean;
  reducedMotion: boolean;
  onOpen: () => void;
  onEditPackages: () => void;
  onPriorityChange: (priority: Card["priority"]) => void;
  onTagsChange: (tags: string[]) => void;
  onStatusChange: (status: Status) => void;
  onToggle: () => void;
}) {
  const bodyId = useId();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.repoId,
    disabled: pending || disabled,
    transition: reducedMotion
      ? null
      : { duration: 220, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
  });
  return (
    <article
      ref={setNodeRef}
      className={`repo-card ${isDragging ? "dragging" : ""} ${pending ? "saving" : ""} ${collapsed ? "collapsed" : ""}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <div className="card-top">
        <h3>
          <button
            type="button"
            ref={setActivatorNodeRef}
            className="mc-button drag-handle"
            {...attributes}
            {...listeners}
            disabled={pending || disabled}
            aria-label={`拖曳 ${card.fullName}`}
            title={pending ? "儲存中…" : "拖曳移動卡片"}
          >
            <GripVertical size={18} />
            <span className="card-title">{card.name}</span>
          </button>
        </h3>
        <span
          className="card-priority card-priority-control"
          data-priority={card.priority ?? undefined}
        >
          {card.priority ? (
            <span aria-hidden="true">{card.priority.toUpperCase()}</span>
          ) : (
            <Flag size={13} aria-hidden="true" />
          )}
          <ChevronDown size={11} aria-hidden="true" />
          <select className="mc-field"
            aria-label={`${card.fullName} 的優先級`}
            title="修改優先級"
            value={card.priority ?? ""}
            disabled={pending || disabled || isDragging}
            onChange={(e) => {
              const priority =
                priorities.find((item) => item === e.target.value) ?? null;
              if (priority !== card.priority) onPriorityChange(priority);
            }}
          >
            <option value="">未設定</option>
            {priorities.map((priority) => (
              <option key={priority} value={priority}>
                {priorityLabels[priority]}
              </option>
            ))}
          </select>
        </span>
        <button
          type="button"
          className="mc-icon-button icon-button card-toggle"
          aria-label={`${collapsed ? "展開" : "收合"} ${card.fullName}`}
          aria-expanded={!collapsed}
          aria-controls={bodyId}
          onClick={onToggle}
        >
          {collapsed ? <ChevronRight size={18} /> : <ChevronDown size={18} />}
        </button>
      </div>
      <div id={bodyId} hidden={collapsed}>
        <CardContent card={card} onOpen={onOpen} />
        {hasNpmTag(card.tags) && (
          <div className="npm-list">
            {card.npmPackages?.length ? card.npmPackages.map(name =>
              <NpmPackage key={name} name={name}/>
            ) : <button className="npm-add" type="button" onClick={onEditPackages}>＋ 填寫 npm 套件名稱</button>}
          </div>
        )}
      </div>
      <div className="card-controls">
        {collapsed ? null : (
          <div className="card-status">
            <select
              className="mc-field"
              aria-label={`${card.name} 的狀態`}
              value={card.status}
              disabled={pending || disabled}
              onChange={(e) => {
                const status = statuses.find((item) => item === e.target.value);
                if (status && status !== card.status) onStatusChange(status);
              }}
            >
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {labels[status]}
                </option>
              ))}
            </select>
            <span title={card.reason}>ⓘ</span>
          </div>
        )}
        <MaintenanceTagCheckbox
          tag={npmTag}
          tags={card.tags}
          disabled={pending || disabled || isDragging}
          label={`${card.fullName} 的 npm 標籤`}
          onChange={onTagsChange}
        />
        <MaintenanceTagCheckbox
          tags={card.tags}
          disabled={pending || disabled || isDragging}
          label={`${card.fullName} 的${unmaintainedTag}標籤`}
          onChange={onTagsChange}
        />
      </div>
    </article>
  );
}
function Column({
  status,
  count,
  collapsed,
  over,
  toggle,
  children,
}: {
  status: Status;
  count: number;
  collapsed: boolean;
  over: boolean;
  toggle: () => void;
  children: ReactNode;
}) {
  const { setNodeRef } = useDroppable({ id: `column:${status}` });
  const bodyId = useId();
  const Chevron = collapsed ? ChevronRight : ChevronDown;
  return (
    <section
      ref={setNodeRef}
      className={`column ${collapsed ? "collapsed" : ""} ${over ? "drop-target" : ""}`}
      aria-label={labels[status]}
    >
      <h2 className="column-header">
        <button
          type="button"
          className="mc-button column-toggle"
          aria-label={`${collapsed ? "展開" : "收合"} ${labels[status]}，${count} 個 repo`}
          aria-expanded={!collapsed}
          aria-controls={bodyId}
          onClick={toggle}
        >
          <i className={`status-dot ${status}`} />
          <span className="column-title">{labels[status]}</span>
          <span className="column-count">{count}</span>
          <Chevron size={18} className="column-toggle-icon" />
        </button>
      </h2>
      <div id={bodyId} hidden={collapsed}>
        <p className="column-caption">{descriptions[status]}</p>
        <div className="card-stack">
          {collapsed ? null : children}
          {count === 0 ? (
            <div className="empty-column">拖曳 repo 到這裡</div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
export function KanbanBoard({
  cards,
  visibleIds,
  pending,
  disabled,
  collapsedColumns,
  collapsedCards,
  onToggleColumn,
  onToggleCard,
  onOpen,
  onSave,
}: Props) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overStatus, setOverStatus] = useState<Status | null>(null);
  const [draft, setDraft] = useState<Card[] | null>(null);
  const draftRef = useRef<Card[] | null>(null);
  const keyboardTarget = useRef<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const collision: CollisionDetection = (args) => {
    if (!args.pointerCoordinates) {
      return keyboardTarget.current
        ? [{ id: keyboardTarget.current }]
        : closestCenter(args);
    }
    const hits = pointerWithin(args);
    const cards = hits.filter((hit) => !String(hit.id).startsWith("column:"));
    return cards.length ? cards : hits;
  };
  const keyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
    const { code } = event;
    const acrossColumns = code === "ArrowLeft" || code === "ArrowRight";
    if (!acrossColumns && code !== "ArrowUp" && code !== "ArrowDown") return;
    event.preventDefault();
    const step = code === "ArrowRight" || code === "ArrowDown" ? 1 : -1;
    const items = draftRef.current ?? cards;
    const overId = keyboardTarget.current ?? String(args.active);
    const current = target(overId, items);
    if (!current) return;

    let nextId: string | undefined;
    if (acrossColumns) {
      const next = statuses[statuses.indexOf(current) + step];
      if (next) nextId = `column:${next}`;
    } else {
      const siblings = items
        .filter(
          (card) => card.status === current && visibleIds.has(card.repoId),
        )
        .sort(compareCards);
      const currentId = overId.startsWith("column:") ? args.active : overId;
      const index = siblings.findIndex((card) => card.repoId === currentId);
      if (index >= 0) nextId = siblings[index + step]?.repoId;
    }
    if (!nextId) return;
    const rect = args.context.droppableRects.get(nextId);
    const activeRect = args.context.collisionRect;
    if (!rect || !activeRect) return;
    keyboardTarget.current = nextId;
    return {
      x: rect.left + (rect.width - activeRect.width) / 2,
      y: acrossColumns
        ? rect.top
        : rect.top + (rect.height - activeRect.height) / 2,
    };
  };
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: keyboardCoordinates,
    }),
  );
  const display = draft ?? cards;
  const active = display.find((card) => card.repoId === activeId);
  function target(id: string, items: Card[]): Status | undefined {
    return id.startsWith("column:")
      ? statuses.find((status) => id === `column:${status}`)
      : items.find((card) => card.repoId === id)?.status;
  }
  function preview(event: DragOverEvent) {
    if (!event.over) {
      setOverStatus(null);
      return;
    }
    const items = draftRef.current ?? cards;
    const status = target(String(event.over.id), items);
    setOverStatus(status ?? null);
    const card = items.find((item) => item.repoId === String(event.active.id));
    if (!card || !status || card.status === status) return;
    const change = placeCard(items, card.repoId, status, String(event.over.id));
    const next = items.map((item) =>
      item.repoId === card.repoId ? { ...item, ...change } : item,
    );
    draftRef.current = next;
    setDraft(next);
  }
  function reset() {
    setActiveId(null);
    setOverStatus(null);
    setDraft(null);
    draftRef.current = null;
    keyboardTarget.current = null;
  }
  function drop(event: DragEndEvent) {
    const original = cards.find(
      (card) => card.repoId === String(event.active.id),
    );
    const items = draftRef.current ?? cards;
    const current = items.find(
      (card) => card.repoId === String(event.active.id),
    );
    const status = event.over
      ? target(String(event.over.id), items)
      : undefined;
    if (original && current && status && event.over) {
      const overId = String(event.over.id);
      const translated = event.active.rect.current.translated;
      const peers = cards
        .filter((card) => card.status === status)
        .sort(compareCards);
      const after =
        original.status === status && current.status === status
          ? peers.findIndex((card) => card.repoId === original.repoId) <
            peers.findIndex((card) => card.repoId === overId)
          : translated
            ? translated.top + translated.height / 2 >
              event.over.rect.top + event.over.rect.height / 2
            : false;
      const changes =
        overId === original.repoId
          ? { status, position: current.position }
          : placeCard(items, original.repoId, status, overId, after);
      if (
        changes.status !== original.status ||
        changes.position !== original.position
      )
        void onSave(original, changes).catch(() => {});
    }
    reset();
  }
  return (
    <DndContext
      id="repository-board"
      sensors={sensors}
      collisionDetection={collision}
      onDragStart={({ active }) => {
        setActiveId(String(active.id));
        draftRef.current = cards;
        setDraft(cards);
      }}
      onDragOver={preview}
      onDragCancel={reset}
      onDragEnd={drop}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            "按空白鍵拿起卡片，以方向鍵移動，再按空白鍵放下，或按 Esc 取消。",
        },
        announcements: {
          onDragStart: ({ active }) =>
            `已拿起 ${cards.find((card) => card.repoId === active.id)?.name ?? "卡片"}`,
          onDragOver: ({ over }) =>
            over
              ? `移動到 ${labels[target(String(over.id), draftRef.current ?? cards) ?? "backlog"]}`
              : "目前不在可放置區域",
          onDragEnd: ({ over }) =>
            over ? "已放下卡片，正在儲存" : "已取消移動",
          onDragCancel: () => "已取消移動",
        },
      }}
    >
      <section className="kanban" aria-label="Repository 看板">
        {statuses.map((status) => {
          const columnCards = display
            .filter(
              (card) => card.status === status && visibleIds.has(card.repoId),
            )
            .sort(compareCards);
          return (
            <Column
              key={status}
              status={status}
              count={columnCards.length}
              collapsed={collapsedColumns.has(status)}
              toggle={() => onToggleColumn(status)}
              over={activeId !== null && status === overStatus}
            >
              <SortableContext
                items={columnCards.map((card) => card.repoId)}
                strategy={verticalListSortingStrategy}
              >
                {columnCards.map((card) => (
                  <SortableCard
                    key={card.repoId}
                    card={card}
                    pending={pending.has(card.repoId)}
                    disabled={disabled}
                    collapsed={collapsedCards.has(card.repoId)}
                    reducedMotion={reducedMotion}
                    onOpen={() => onOpen(card.repoId)}
                    onEditPackages={() => onOpen(card.repoId, true)}
                    onToggle={() => onToggleCard(card.repoId)}
                    onPriorityChange={(priority) => {
                      void onSave(card, { priority }).catch(() => {});
                    }}
                    onTagsChange={(tags) => {
                      void onSave(card, { tags }).catch(() => {});
                    }}
                    onStatusChange={(status) => {
                      void onSave(
                        card,
                        placeCard(cards, card.repoId, status, null),
                      ).catch(() => {});
                    }}
                  />
                ))}
              </SortableContext>
            </Column>
          );
        })}
      </section>
      <DragOverlay
        dropAnimation={
          reducedMotion
            ? null
            : { duration: 240, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }
        }
      >
        {active ? (
          <article className="repo-card drag-overlay" aria-hidden="true">
            <div className="card-top">
              <div className="drag-handle">
                <GripVertical size={18} />
                <span className="card-title">{active.name}</span>
              </div>
              <PriorityBadge priority={active.priority} />
            </div>
            {collapsedCards.has(active.repoId) ? null : (
              <>
                <CardContent card={active} />
                <div className="overlay-status">{labels[active.status]}</div>
              </>
            )}
          </article>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
