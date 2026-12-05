import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { sourceUrl } from "@/lib/guide-model";

export function architectureHref(
  repoUrl: string,
  path: string,
  href: string | undefined,
): string | null {
  if (
    !href ||
    href !== href.trim() ||
    /[\\\p{Cc}]/u.test(href) ||
    href.startsWith("//")
  )
    return null;
  try {
    if (/^[a-z][a-z\d+.-]*:/i.test(href)) {
      const url = new URL(href);
      return url.protocol === "https:" && !url.username && !url.password
        ? url.href
        : null;
    }
    // URL resolves dot segments (including percent-encoded dots). Encoded separators
    // must not gain path meaning when GitHub decodes the routed pathname.
    if (/%(?:2f|5c|25)/i.test(href.split(/[?#]/, 1)[0])) return null;
    const root = `${repoUrl}/blob/HEAD/`;
    const url = href.startsWith("/")
      ? new URL(href.slice(1), root)
      : new URL(href, sourceUrl(repoUrl, path));
    return url.href.startsWith(root) ? url.href : null;
  } catch {
    return null;
  }
}

export function ArchitectureDocument({
  document,
  repoUrl,
  open,
}: {
  document: { path: string; content: string };
  repoUrl: string;
  open: boolean;
}) {
  return (
    <details className="architecture-document" open={open}>
      <summary>架構文件</summary>
      <div className="markdown">
        <Markdown
          skipHtml
          remarkPlugins={[remarkGfm]}
          components={{
            img: ({ alt }) => (
              <span className="image-placeholder">
                [圖片：{alt || "至 GitHub 檢視"}]
              </span>
            ),
            a: ({ href, children }) => {
              const target = architectureHref(repoUrl, document.path, href);
              return target ? (
                <a href={target} target="_blank" rel="noreferrer">
                  {children}
                </a>
              ) : (
                <span>{children}</span>
              );
            },
          }}
        >
          {document.content}
        </Markdown>
      </div>
    </details>
  );
}
