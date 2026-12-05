# GitHub Kanban

[開啟看板](https://github-kanban-ntustray.vercel.app/) · [試用示範](https://github-kanban-ntustray.vercel.app/demo) · [GitHub App](https://github.com/apps/mingray-repo-kanban)

以 GitHub repository 為卡片的個人看板。只用 GitHub 登入；原始碼、Issue 與 repo 文件維持唯讀。

## 功能

- `Legacy / Backlog / In progress / Verify / Formal / Archive` 六欄看板；最左側 Legacy 預設收合。
- 黑色 / 淺色主題切換，自動記住偏好。
- 卡片拖曳即時預覽、排序位移與放下動畫；支援滑鼠、觸控與鍵盤，遵循 reduced motion 設定。
- 使用卡片上方拖曳把手移動；鍵盤按 Space 拿起、方向鍵移動、Space 放下、Esc 取消。
- 列出 GitHub App 可存取的所有 repositories，包含分頁與授權的 private repos。
- 拖曳或下拉選單修改狀態，搜尋 repo、描述與備註，依語言和可見範圍篩選。
- 在卡片標題旁或詳情設定優先級（P1 紅、P2 琥珀、P3 藍），在詳情編輯自訂標籤。看板可直接搜尋優先級與標籤。
- 勾選或取消卡片右下角的「不再維護」方框會立即儲存，收合卡片後也能操作。
- 在卡片的「專案資料」閱讀 `TODO.md`、`README.md`、`AGENTS.md`。看板從根目錄、`docs/`、`.github/` 尋找文件，支援大小寫。
- 獨立儲存每人的狀態、備註與欄內排序；同步保留手動修改，儲存失敗還原卡片。
- Agent read / write token、90 天有效期、即時撤銷、OpenAPI、`llms.txt`、JSON 匯出。
- 版本衝突回傳 `409`，修改紀錄區分 human / agent。
- `/demo` 可試用，不會讀取或儲存真實 repo 資料。

架構導覽請見[資料同步、流程閱讀與修改入口](agents/architecture/README.md)。

## 從主選單查看專案流程

1. 在桌面左側欄或手機頂部主選單點「專案流程」。
2. 在「GitHub 專案」選擇 repository，再從「程式流程」選一條流程。以 `github-kanban` 的「把 GitHub 專案同步到看板」為例，從同步按鈕、讀取 GitHub 到卡片出現在狀態欄，每一步都可點擊來源前往 GitHub 的對應程式碼。
3. 要了解 CI，選「GitHub Actions」查看觸發事件與 job 相依圖。點選 job 可看到它等待哪些前置 job，「查看 YAML」會開啟對應的 workflow 檔案。

網址中的 `repo` 使用完整的 `owner/repository`。登入後可直接開啟 [github-kanban 的專案流程](https://github-kanban-ntustray.vercel.app/?view=workflows&repo=ntustRay%2Fgithub-kanban)，或從[公開 demo](https://github-kanban-ntustray.vercel.app/demo?view=workflows&repo=ntustRay%2Fgithub-kanban) 閱讀同一份流程範例。

| 來源 | 可讀取的內容 |
| --- | --- |
| 根目錄 `project.json` | v1 專案類型、程式入口、可複製的指令，以及維護者可選填的產品流程 `workflows`。 |
| `agents/architecture/README.md` | 專案還沒有填寫產品流程時，若 manifest 的 `entrypoints` 已列出這份架構文件，看板會讀取其 Markdown（最多 64 KiB）。 |
| `.repotrail/workflow.json` | RepoTrail 的 snapshotId、模組、calls／imports、註解核對狀態和來源行號。 |
| `.github/workflows/*.yml` 或 `*.yaml` | 最多 25 份 GitHub Actions 定義的觸發事件、job ID 與 needs。 |

先在執行 CodeGraph 的環境啟用支援 workflow 匯出的 RepoTrail，設定 `.repotrail.json` 的 `publishWorkflow` 為 `true`。首次執行 `codegraph init --yes --local-only`，後續執行 `codegraph sync`。提交更新後的 `.repotrail/workflow.json`，看板即可讀取。完整索引保存在本機。Actions YAML 由看板直接讀取，只需原有的 Contents 讀取權限。

### 在 project.json 描述產品流程

維護者依照實作核對每個步驟，再把流程加進 v1 manifest 的 `workflows` 陣列。例如可以先描述「選擇 repo」和「讀取流程」兩步。

```json
{
  "workflows": [
    {
      "id": "read-project-workflow",
      "title": "從主選單閱讀專案流程",
      "steps": [
        { "label": "從「GitHub 專案」選取 repo", "path": "src/components/workflow-workspace.tsx" },
        { "label": "從預設分支讀取專案流程", "path": "src/lib/repository-guide.ts" }
      ]
    }
  ]
}
```

同一 repo 內的流程 `id` 必須唯一。每份 manifest 最多 32 個流程，每個流程依執行順序列出 1–32 個步驟。`path` 填相對於 repo 根目錄的檔案路徑，有明確來源行號時可加上從 1 起算的整數 `line`。舊專案可以沿用原本的 v1 manifest。

## 以同一份格式建立新 repo

先準備 Git、Bun、Python 3.10+、CodeGraph 1.6.7，並為該 runtime 啟用支援 `publishWorkflow` 的 RepoTrail。從本 repo 根目錄執行，目標目錄須尚未建立。

```sh
bun run new-repo ../my-library --kind library --description "我的共用套件"
bun run new-repo ../my-site --kind web-app --description "我的網站"
```

指令會產生可執行的範例、三份 Markdown、project.json、CI 與 RepoTrail 設定，執行測試、build 和真正的 codegraph init，再建立第一個本機 commit。產生的 repo 可獨立使用。將它正常推到有授權給看板的空 GitHub repo，即可開卡讀取。

建立器會在新 repo 啟用 `.githooks/pre-commit`，以 Git index 驗證即將提交的檔案。之後重新 clone 可用 `git config --local core.hooksPath .githooks` 啟用。GitHub Actions 會檢查根 commit 和目前 commit。GitHub 上另行建立的 repo 需採用本模板或自行加入相同的檢查。

## 本機開發

1. 安裝 Bun 1.4.4 與 Node.js 22+。
2. `bun install --frozen-lockfile`。
3. 複製 `.env.example` 為 `.env.local`，設定資料庫與 GitHub App credentials。
4. `bun run db:migrate` 建立 Better Auth 與看板資料表。
5. `bun dev`，開啟 `http://localhost:3000`。

```sh
bun run check
bun test
bun run build
```

## GitHub App

正式站使用 **MingRay Repo Kanban**，App slug 為 `mingray-repo-kanban`。GitHub 不允許 App 名稱以 GitHub 開頭；網站名稱維持 GitHub Kanban。

建立可供任何帳號安裝的 public GitHub App。設定：

| 項目                   | 值                                            |
| ---------------------- | --------------------------------------------- |
| Homepage URL           | 正式站網址                                    |
| Callback URL           | `https://你的正式站/api/auth/callback/github` |
| Setup URL              | 正式站網址                                    |
| Webhook                | 不啟用                                        |
| Repository permissions | Contents: Read-only；Metadata: Read-only      |
| Account permissions    | Email addresses: Read-only                    |
| Installation           | Any account                                   |

將 Client ID、Client secret 放到 `GITHUB_CLIENT_ID`、`GITHUB_CLIENT_SECRET`。設定 `NEXT_PUBLIC_GITHUB_APP_SLUG`。
每個使用者以自己的 GitHub 登入，並安裝 App。要列出所有 private repos，安裝時選 **All repositories**；組織可能需要管理員同意。
GitHub App 的權限不包含 repo 寫入。網站的 GitHub API client 只實作 GET。

## Neon / Vercel

1. Neon 建立專用 Postgres project。應用使用 pooled URL；migrations 使用 direct URL。
2. 設定 `DATABASE_URL`、`BETTER_AUTH_SECRET`（至少 32 隨機 bytes）、`BETTER_AUTH_URL`（正式站 origin），以及 GitHub App credentials。
3. 執行 migrations，再部署到 Vercel。`vercel.json` 在部署前執行 typecheck、unit tests 與 build。
4. `GET /api/health` 應回傳資料庫 ready、GitHub configured。
5. 測試登入、登出、重新整理、private repos、文件、備註與第二個帳號的隔離。

Production 與 Preview 使用不同 Neon branches。勿把 production credentials 放到不可信任的 PR build。

## 分類規則

| 訊號                      | 初始狀態    |
| ------------------------- | ----------- |
| GitHub archived           | Archive     |
| 空 repo / fork            | Backlog     |
| 最近 30 天有 push         | In progress |
| 較久未 push，但有網站連結 | Verify      |
| 其他                      | Backlog     |

Legacy 由使用者將舊專案移入；不會自動搬動既有卡片。Formal 需人確認。較久沒更新不能直接推定已封存。可在資料庫為特定 GitHub 帳號設定初始建議；設定只在新卡片第一次同步時使用。

## Agent API

登入後進入 **Agent access** 建立 token。只存 token hash，原始值只顯示一次。
完整規格：`/openapi.json`；操作摘要：`/llms.txt`。

```sh
export GKB_URL="https://你的正式站"
export GKB_TOKEN="在本機設定，不要 commit"
curl "$GKB_URL/api/board" -H "Authorization: Bearer $GKB_TOKEN"
```

```http
PATCH /api/board/123456
Authorization: Bearer <token>
Content-Type: application/json

{"status":"verify","notes":"Unit tests 通過，等待驗收","version":0}
```

PATCH 也可提供 `position`（-1e12 到 1e12 的有限數值）；欄內依 position、fullName 遞增排序。插入兩張卡片之間時使用位置中點。

`priority` 可設為 `"p1"`、`"p2"` 或 `"p3"`，傳 `null` 清除。傳入 `tags` 會取代整組標籤，傳 `[]` 清除。最多 8 個標籤，每個最多 24 字。同步會保留這兩個欄位。

遇到 `409` 重新讀取卡片並合併修改。Agent token 不能建立其他 token，不能修改 repo。

## 技術與資料

Next.js App Router、React、dnd-kit、TypeScript、Bun、Biome、Better Auth、node-postgres、Neon、Vercel。
每筆看板資料以 `(user_id, repo_id)` 分開儲存。所有讀寫由 server 驗證使用者。
OAuth token 加密儲存；browser session cookie 為 HttpOnly；browser 寫入檢查同源。
不保存完整 repo 程式碼，文件按需從 GitHub 讀取。Markdown 不執行 HTML，不自動下載外部圖片。

## 驗證

- TypeScript、Biome、21 項 unit tests 與 Vercel build 通過。
- 獨立 Neon branch 驗證使用者資料隔離、token 權限與撤銷、版本衝突、修改紀錄及同步保留手動內容。
- 正式站驗證 GitHub 登入、登出、重新登入、public / private repos 同步及私人 README 預覽。
- 正式站驗證 TODO / README / AGENTS 預覽、狀態與備註儲存，重新登入後內容仍保留。

## 限制

- GitHub rate limit、撤銷授權或組織政策可能影響同步；介面會顯示錯誤。
- 首次同步依 repo 數量與 GitHub 回應速度而定；每人最多每分鐘同步一次。
- 只搜尋三個指定目錄，未遞迴搜尋整個 repository；超過 200 KB 的文件請在 GitHub 閱讀。
- 儲存狀態時會重新確認 GitHub 存取權限；多個人對同 repo 各有自己的個人看板。
