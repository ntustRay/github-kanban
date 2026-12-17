import { useState } from "react";
import { lookupRelease } from "@/lib/npm";

export function NpmPackage({ name }: { name: string }) {
  const [status, setStatus] = useState("");
  const busy = status === "查詢中…";
  return (
    <div className="npm-package">
      <a
        href={`https://www.npmjs.com/package/${name}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        {name}
      </a>
      <button
        type="button"
        disabled={busy}
        aria-live="polite"
        title={`向 npm 查詢 ${name} 的公開版本`}
        onClick={async () => {
          setStatus("查詢中…");
          setStatus(await lookupRelease(name));
        }}
      >
        <span className="npm-sr">{name} </span>
        {status || "查版本"}
      </button>
    </div>
  );
}
