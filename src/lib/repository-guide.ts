import { parseDocument } from "yaml";
import { z } from "zod";
import { githubGet } from "./github";
import {
  type ActionWorkflow,
  architecturePath,
  type Guide,
} from "./guide-model";
import { HttpError } from "./http-error";
import type { Repository } from "./model";
import { projectSchema } from "./project";

import { trailSchema } from "./trail";

const fileSchema = z.object({
  type: z.literal("file"),
  encoding: z.string(),
  content: z.string(),
  size: z.number(),
});
const workflowDirectory = ".github/workflows";
const directorySchema = z.array(
  z.object({ name: z.string(), type: z.string() }),
);
function isMissing(error: unknown) {
  return error instanceof HttpError && error.status === 404;
}
function explain(error: unknown) {
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    return issue
      ? [issue.path.join("."), issue.message].filter(Boolean).join(" — ")
      : "格式不符";
  }
  return error instanceof Error ? error.message : "無法讀取";
}
function names(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value))
    return value.filter((item): item is string => typeof item === "string");
  return value && typeof value === "object" ? Object.keys(value) : [];
}
export async function repositoryGuide(
  repo: Repository,
  token: string,
): Promise<Guide> {
  const base =
    "/repos/" +
    repo.full_name.split("/").map(encodeURIComponent).join("/") +
    "/contents/";
  const errors: string[] = [];
  const get = (path: string) =>
    githubGet(
      base +
        path.split("/").map(encodeURIComponent).join("/") +
        "?ref=" +
        encodeURIComponent(repo.default_branch),
      token,
    );
  async function readText(path: string, maxBytes: number) {
    const file = fileSchema.parse(await get(path));
    if (file.size > maxBytes || file.encoding !== "base64")
      throw new Error("檔案過大或編碼不支援");
    const data = Buffer.from(file.content, "base64");
    if (data.length > maxBytes) throw new Error("檔案過大");
    return data.toString("utf8");
  }
  async function readJson<T>(
    path: string,
    schema: z.ZodType<T>,
    maxBytes: number,
  ) {
    try {
      return schema.parse(JSON.parse(await readText(path, maxBytes)));
    } catch (error) {
      if (!isMissing(error)) errors.push(path + " — " + explain(error));
      return null;
    }
  }
  async function readProject() {
    const project = await readJson("project.json", projectSchema, 65536);
    if (
      project?.workflows?.length ||
      !project?.entrypoints.some((entry) => entry.path === architecturePath)
    ) {
      return { project };
    }
    try {
      const content = await readText(architecturePath, 65536);
      return {
        project,
        architecture: { path: architecturePath, content } as const,
      };
    } catch (error) {
      errors.push(`${architecturePath} — ${explain(error)}`);
      return { project, architecture: null };
    }
  }
  async function readAction(name: string): Promise<ActionWorkflow> {
    const path = workflowDirectory + "/" + name;
    try {
      const doc = parseDocument(await readText(path, 200000), {
        schema: "core",
        prettyErrors: false,
      });
      if (doc.errors.length) throw new Error("無法解析 workflow YAML");
      const job = z.object({
        needs: z.union([z.string(), z.array(z.string())]).optional(),
      });
      const workflow = z
        .object({
          name: z.string().optional(),
          on: z.union([
            z.string(),
            z.array(z.string()),
            z.record(z.string(), z.unknown()),
          ]),
          jobs: z.record(z.string(), job),
        })
        .parse(doc.toJS({ maxAliasCount: 20 }));
      return {
        path,
        name: workflow.name ?? name,
        events: names(workflow.on),
        jobs: Object.entries(workflow.jobs).map(([id, value]) => ({
          id,
          needs: names(value.needs),
        })),
        error: null,
      };
    } catch (error) {
      return { path, name, events: [], jobs: [], error: explain(error) };
    }
  }
  async function readActions() {
    const actions: ActionWorkflow[] = [];
    try {
      const files = directorySchema
        .parse(await get(workflowDirectory))
        .filter(
          (entry) =>
            entry.type === "file" && /^[^/\\]+\.ya?ml$/i.test(entry.name),
        )
        .sort((a, b) => a.name.localeCompare(b.name));
      const limit = Math.min(25, files.length);
      for (let i = 0; i < limit; i += 5) {
        actions.push(
          ...(await Promise.all(
            files
              .slice(i, Math.min(i + 5, limit))
              .map((file) => readAction(file.name)),
          )),
        );
      }
      return { actions, actionCount: files.length };
    } catch (error) {
      if (!isMissing(error))
        errors.push(workflowDirectory + " — " + explain(error));
      return { actions, actionCount: 0 };
    }
  }
  const [projectGuide, repoTrail, workflows] = await Promise.all([
    readProject(),
    readJson(".repotrail/workflow.json", trailSchema, 900000),
    readActions(),
  ]);
  return { ...projectGuide, repoTrail, ...workflows, errors: errors.sort() };
}
