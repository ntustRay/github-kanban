import { z } from "zod";

export const statuses = [
  "legacy",
  "backlog",
  "in_progress",
  "verify",
  "formal",
  "archive",
] as const;
export type Status = (typeof statuses)[number];
export const labels: Record<Status, string> = {
  legacy: "Legacy",
  backlog: "Backlog",
  in_progress: "In progress",
  verify: "Verify",
  formal: "Formal",
  archive: "Archive",
};
export const descriptions: Record<Status, string> = {
  legacy: "舊專案，暫不維護",
  backlog: "待開始",
  in_progress: "開發中",
  verify: "待驗證",
  formal: "正式使用",
  archive: "封存",
};

export const priorities = ["p1", "p2", "p3"] as const;
export type Priority = (typeof priorities)[number];
export const priorityLabels: Record<Priority, string> = {
  p1: "P1 高",
  p2: "P2 中",
  p3: "P3 低",
};
export const prioritySchema = z.enum(priorities).nullable();
export const maxTags = 8;
export const maxTagLength = 24;
export const unmaintainedTag = "不再維護";
export const npmTag = "npm";
export const npmName = z
  .string()
  .trim()
  .min(1)
  .max(214)
  .regex(
    /^(?:@[a-z0-9~-][a-z0-9._~-]*\/)?[a-z0-9~-][a-z0-9._~-]*$/,
    "請輸入套件名稱，例如 @scope/name",
  );
export const npmPackagesSchema = z
  .array(npmName)
  .max(20, "每張卡最多 20 個套件")
  .transform((names) => [...new Set(names)]);

export function hasNpmTag(tags: string[]) {
  return tags.some((tag) => tag.toLowerCase() === npmTag);
}

export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  return tags
    .map((tag) =>
      tag === "不在維護"
        ? unmaintainedTag
        : tag.toLowerCase() === npmTag
          ? npmTag
          : tag,
    )
    .filter((tag) => {
      const key = tag.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export const tagsSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1, "標籤不可空白")
      .max(maxTagLength, `每個標籤最多 ${maxTagLength} 字`)
      .regex(/^[^,，、\p{Cc}]+$/u, "標籤不可包含分隔符號或控制字元"),
  )
  .max(maxTags, `最多 ${maxTags} 個標籤`)
  .transform(normalizeTags);

export const githubRepoSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  full_name: z.string(),
  owner: z.object({ login: z.string() }),
  description: z.string().nullable(),
  html_url: z.string().url(),
  homepage: z.string().nullable().optional(),
  private: z.boolean(),
  archived: z.boolean(),
  fork: z.boolean(),
  size: z.number(),
  default_branch: z.string(),
  language: z.string().nullable(),
  pushed_at: z.string().nullable(),
  updated_at: z.string(),
  open_issues_count: z.number(),
});
export type Repository = z.infer<typeof githubRepoSchema>;
export type Card = {
  repoId: string;
  fullName: string;
  name: string;
  description: string | null;
  url: string;
  homepage: string | null;
  isPrivate: boolean;
  language: string | null;
  status: Status;
  notes: string;
  priority: Priority | null;
  tags: string[];
  npmPackages?: string[];
  reason: string;
  source: "auto" | "manual";
  position: number;
  version: number;
  pushedAt: string | null;
  updatedAt: string;
};
export type Document = {
  name: string;
  path: string | null;
  content: string | null;
  error: string | null;
};
export function documentTabName(
  documents: Document[],
  selectedName: string | null,
): string {
  return (
    selectedName ??
    documents.find((document) => document.content !== null)?.name ??
    "TODO.md"
  );
}

export const editSchema = z
  .object({
    status: z.enum(statuses).optional(),
    notes: z.string().max(20000).optional(),
    priority: prioritySchema.optional(),
    tags: tagsSchema.optional(),
    npmPackages: npmPackagesSchema.optional(),
    position: z.number().min(-1e12).max(1e12).optional(),
    version: z.number().int().min(0),
  })
  .strict()
  .refine(
    (v) =>
      v.status !== undefined ||
      v.notes !== undefined ||
      v.priority !== undefined ||
      v.tags !== undefined ||
      v.npmPackages !== undefined ||
      v.position !== undefined,
    "至少提供狀態、備註、優先級、標籤、套件或排序位置",
  );
export type CardEdit = z.infer<typeof editSchema>;
export type CardChanges = Omit<CardEdit, "version">;

export function classify(
  repo: Repository,
  now = Date.now(),
): { status: Status; reason: string } {
  if (repo.archived)
    return { status: "archive", reason: "GitHub 已標記 archived" };
  if (repo.size === 0)
    return { status: "backlog", reason: "Repo 尚無程式內容" };
  if (repo.fork)
    return { status: "backlog", reason: "Fork repo，等待確認用途" };
  const age = repo.pushed_at
    ? (now - Date.parse(repo.pushed_at)) / 86400000
    : Infinity;
  if (age <= 30)
    return { status: "in_progress", reason: "最近 30 天有 push，先列開發中" };
  if (
    repo.homepage?.startsWith("https://") ||
    repo.homepage?.startsWith("http://")
  )
    return { status: "verify", reason: "有網站連結；仍需人工確認可正式使用" };
  return { status: "backlog", reason: "缺少可確認的進度訊號，待整理" };
}
