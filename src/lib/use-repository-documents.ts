"use client";

import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { demoDocuments, demoGuide } from "./demo";
import { emptyGuide, guideSchema } from "./guide-model";
import { jsonRequest } from "./http-client";
import type { Card, Document } from "./model";

const responseSchema = guideSchema.extend({
  documents: z.array(
    z.object({
      name: z.string(),
      path: z.string().nullable(),
      content: z.string().nullable(),
      error: z.string().nullable(),
    }),
  ),
});
const empty = { guide: emptyGuide, documents: [] as Document[], error: "" };

export function useRepositoryDocuments(card: Card | null, demo: boolean) {
  const repoId = card?.repoId;
  const [refresh, setRefresh] = useState(0);
  // A new selection or retry must hide the previous response before effects run.
  const request = useMemo(
    () => (demo || !repoId ? null : { repoId, refresh }),
    [demo, repoId, refresh],
  );
  const [result, setResult] = useState<{
    request: NonNullable<typeof request>;
    data: typeof empty;
  } | null>(null);

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    const path = `/api/board/${encodeURIComponent(request.repoId)}/documents?refresh=${request.refresh}`;
    void jsonRequest(path, { signal: controller.signal })
      .then((value) => {
        if (controller.signal.aborted) return;
        const { documents, ...guide } = responseSchema.parse(value);
        setResult({ request, data: { documents, guide, error: "" } });
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        const error = cause instanceof Error ? cause.message : "無法讀取文件";
        setResult({ request, data: { ...empty, error } });
      });
    return () => controller.abort();
  }, [request]);

  const data =
    demo && card
      ? {
          guide: repoId === "9" ? demoGuide : emptyGuide,
          documents: demoDocuments,
          error: "",
        }
      : result && result.request === request
        ? result.data
        : empty;
  return {
    ...data,
    loading: Boolean(request && result?.request !== request),
    reload() {
      if (request) setRefresh((count) => count + 1);
    },
  };
}
