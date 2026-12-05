import { z } from "zod";
import { repoPath } from "./project";

const evidence = z.object({
  path: repoPath,
  line: z.number().int().positive().nullable(),
});
const relation = z.object({
  from: z.string(),
  to: z.string(),
  kind: z.string(),
});
export const trailSchema = z.object({
  schema: z.literal("repotrail/workflow-v1"),
  snapshotId: z.string().regex(/^[0-9a-f]{64}$/),
  partial: z.boolean(),
  totals: z.object({
    modules: z.number().int().nonnegative(),
    connections: z.number().int().nonnegative(),
    annotations: z.number().int().nonnegative(),
  }),
  modules: z.array(z.object({ id: z.string(), label: z.string() })).max(100),
  connections: z
    .array(
      relation.extend({
        count: z.number().int().positive(),
        evidence: evidence.nullable(),
      }),
    )
    .max(100),
  annotations: z
    .array(
      relation.extend({
        label: z.string(),
        state: z.enum(["current", "needs-review"]),
        reason: z.string(),
        evidence,
      }),
    )
    .max(100),
});
