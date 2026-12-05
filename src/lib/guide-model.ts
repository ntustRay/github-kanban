import { z } from "zod";
import { projectSchema, repoPath } from "./project";

import { trailSchema } from "./trail";
export const actionSchema = z.object({
  path: repoPath,
  name: z.string(),
  events: z.array(z.string()),
  jobs: z.array(z.object({ id: z.string(), needs: z.array(z.string()) })),
  error: z.string().nullable(),
});
export const guideSchema = z.object({
  project: projectSchema.nullable(),
  repoTrail: trailSchema.nullable(),
  actions: z.array(actionSchema),
  actionCount: z.number().int().nonnegative(),
  errors: z.array(z.string()),
});
export type Guide = z.infer<typeof guideSchema>;
export type ActionWorkflow = z.infer<typeof actionSchema>;
export const emptyGuide: Guide = {
  project: null,
  repoTrail: null,
  actions: [],
  actionCount: 0,
  errors: [],
};
export function sourceUrl(repoUrl: string, path: string, line?: number | null) {
  return (
    repoUrl +
    "/blob/HEAD/" +
    path.split("/").map(encodeURIComponent).join("/") +
    (line ? "#L" + line : "")
  );
}
