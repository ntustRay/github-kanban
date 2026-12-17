import { z } from "zod";
import { npmName } from "./model";

const release = z.object({
  name: z.string(),
  version: z.string().min(1).max(256),
  deprecated: z.string().optional(),
});

export async function lookupRelease(
  name: string,
  request: (url: string, options: RequestInit) => Promise<Response> = fetch,
) {
  if (!npmName.safeParse(name).success || name !== name.trim())
    return "名稱無效";
  try {
    const response = await request(
      `https://registry.npmjs.org/${name.replace("/", "%2F")}/latest`,
      {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
        signal: AbortSignal.timeout(6000),
      },
    );
    if (response.status === 404) return "查無公開版本";
    if (!response.ok) return "查詢失敗";
    const result = release.safeParse(await response.json());
    if (!result.success || result.data.name !== name) return "回應異常";
    return result.data.deprecated
      ? `已棄用 · ${result.data.version}`
      : `v${result.data.version}`;
  } catch {
    return "查詢失敗";
  }
}
