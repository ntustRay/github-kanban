"use client";

import { useState } from "react";
import { sourceUrl } from "@/lib/guide-model";
import type { Project } from "@/lib/project";

export function ProjectGuide({
  project,
  repoUrl,
}: {
  project: Project;
  repoUrl: string;
}) {
  const [feedback, setFeedback] = useState("");
  async function copy(name: string, command: string) {
    try {
      await navigator.clipboard.writeText(command);
      setFeedback(`已複製 ${name}`);
    } catch {
      setFeedback("請選取指令後手動複製");
    }
  }
  return (
    <>
      <div className="document-path">project.json · {project.kind}</div>
      <div className="markdown project-guide">
        <h3>程式入口</h3>
        <ul>
          {project.entrypoints.map(({ path, purpose }) => (
            <li key={path}>
              <a
                href={sourceUrl(repoUrl, path)}
                target="_blank"
                rel="noreferrer"
              >
                <code>{path}</code>
              </a>
              <div>{purpose}</div>
            </li>
          ))}
        </ul>
        {Object.keys(project.commands).length > 0 && (
          <>
            <h3>驗證指令</h3>
            <dl>
              {Object.entries(project.commands).map(([name, command]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>
                    <code>{command}</code>
                    <button
                      className="mc-button text-button"
                      type="button"
                      aria-label={`複製 ${name} 指令`}
                      onClick={() => void copy(name, command)}
                    >
                      複製
                    </button>
                  </dd>
                </div>
              ))}
            </dl>
            <span role="status">{feedback}</span>
          </>
        )}
      </div>
    </>
  );
}
