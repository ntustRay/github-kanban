import { z } from "zod";

// Paths are joined to a GitHub blob URL one encoded segment at a time.
export const repoPath = z
  .string()
  .min(1)
  .max(512)
  .regex(
    /^(?![\s\S]*(?:^|\/)\.{1,2}(?:\/|$))[^/\\:\p{Cc}]+(?:\/[^/\\:\p{Cc}]+)*$/u,
    "請填寫 repo 根目錄下的相對檔案路徑",
  );
const text = z.string().trim().min(1);
const projectWorkflow = z.object({
  id: text.max(64),
  title: text.max(160),
  steps: z
    .array(
      z.object({
        label: text.max(240),
        path: repoPath,
        line: z.number().int().min(1).max(2147483647).optional(),
      }),
    )
    .min(1)
    .max(32),
});
export const projectSchema = z.object({
  schemaVersion: z.literal(1),
  kind: text.max(64),
  entrypoints: z
    .array(z.object({ path: repoPath, purpose: text.max(240) }))
    .min(1)
    .max(32)
    .refine(
      (entries) =>
        new Set(entries.map((entry) => entry.path)).size === entries.length,
      "入口路徑重複",
    ),
  commands: z.record(
    z.string().regex(/^[a-zA-Z][a-zA-Z0-9:_-]{0,63}$/),
    text.max(512),
  ),
  workflows: z
    .array(projectWorkflow)
    .max(32)
    .refine(
      (flows) => new Set(flows.map((flow) => flow.id)).size === flows.length,
      "流程 id 重複",
    )
    .optional(),
});
export type Project = z.infer<typeof projectSchema>;
