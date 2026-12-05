import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { projectSchema } from "../src/lib/project";

const step = { label: "載入文件", path: "src/guide.ts" };
const flow = { id: "read-guide", title: "讀取專案指南", steps: [step] };
const manifest = {
  schemaVersion: 1,
  kind: "web-app",
  entrypoints: [{ path: step.path, purpose: step.label }],
  commands: {},
};

describe("project.json product flows", () => {
  test("allows an empty flow list and preserves authors' ordering", () => {
    const another = { ...flow, id: "edit-card" };
    for (const workflows of [[], [flow, another]]) {
      expect(projectSchema.parse({ ...manifest, workflows }).workflows).toEqual(
        workflows,
      );
    }
  });

  test("enforces unique identifiers, list sizes and nonempty text", () => {
    const invalidFlows = [
      [flow, { ...flow, id: " read-guide " }],
      Array.from({ length: 33 }, (_, i) => ({ ...flow, id: String(i) })),
      [{ ...flow, id: " " }],
      [{ ...flow, id: "x".repeat(65) }],
      [{ ...flow, title: " " }],
      [{ ...flow, steps: [] }],
      [{ ...flow, steps: Array(33).fill(step) }],
      [{ ...flow, steps: [{ ...step, label: " " }] }],
    ];
    for (const workflows of invalidFlows) {
      expect(projectSchema.safeParse({ ...manifest, workflows }).success).toBe(
        false,
      );
    }
  });

  test("accepts only repository-relative files and positive bounded line numbers", () => {
    const invalidSteps = [
      ...[
        "../src/a.ts",
        "a\u2028/../b",
        "/src/a.ts",
        "https://example.com",
        "C:\\a.ts",
      ].map((path) => ({ ...step, path })),
      ...[-1, 0, 1.5, 2147483648, "12", null].map((line) => ({
        ...step,
        line,
      })),
    ];
    for (const invalid of invalidSteps) {
      const workflows = [{ ...flow, steps: [invalid] }];
      expect(projectSchema.safeParse({ ...manifest, workflows }).success).toBe(
        false,
      );
    }
  });

  test("publishes the same project contract in the documents API schema", () => {
    const spec = JSON.parse(readFileSync("public/openapi.json", "utf8"));
    const schema = z.toJSONSchema(projectSchema, { io: "input" });
    const project =
      spec.components.schemas.RepositoryGuide.properties.project.anyOf[0];
    expect(project.properties).toEqual(schema.properties);
    expect(project.required).toEqual(schema.required);
  });
});
