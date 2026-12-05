# GitHub Kanban 專案架構

每張卡片對應一個 GitHub repository。同一個 repo 的文件來自 GitHub，個人狀態和備註則依登入者儲存在 Neon。修改功能時先確認哪一邊擁有該資料。

## 看板如何組成

1. [board API](../../src/app/api/board/route.ts) 的 GET 讀取目前使用者的卡片。按下同步會呼叫 POST，再由 [syncBoard](../../src/lib/board.ts) 取得可存取的 repo，依 GitHub ID 更新基本資料。同步後要保留手動設定的狀態、優先級、標籤與排序。
2. 從桌面側欄或手機頂部導覽開啟「專案流程」。[Workspace](../../src/components/workspace.tsx) 切換主站頁面，[WorkflowWorkspace](../../src/components/workflow-workspace.tsx) 提供 repo 選單。[網址解析](../../src/lib/workspace-navigation.ts) 以 `view=workflows` 指定頁面，`repo` 是完整的 `owner/repository`。例如 `/demo?view=workflows&repo=ntustRay%2Fgithub-kanban` 會打開 demo 中的 github-kanban。
3. 選取 repo 後，[useRepositoryDocuments](../../src/lib/use-repository-documents.ts) 取得文件與流程資料。登入者的請求經 [documents API](../../src/app/api/board/%5BrepoId%5D/documents/route.ts) 再確認 GitHub 存取權。[repositoryGuide](../../src/lib/repository-guide.ts) 從 default branch 讀取 project.json、RepoTrail 快照和 Actions YAML。[RepositoryWorkflows](../../src/components/repository-workflows.tsx) 顯示流程與來源；卡片的 [Detail](../../src/components/detail.tsx) 共用讀取與顯示邏輯。
4. 編輯看板狀態時，[updateCard](../../src/lib/board.ts) 檢查使用者與卡片版本後寫入 Neon。repo 內容維持唯讀。若有版本衝突，應重新取得卡片再合併修改。

## 常見修改

| 需求 | 從哪裡開始 | 如何驗證 |
| --- | --- | --- |
| 變更主導覽或專案連結 | [Workspace](../../src/components/workspace.tsx)、[網址解析](../../src/lib/workspace-navigation.ts)、[流程頁的專案選單](../../src/components/workflow-workspace.tsx) | 執行[導覽測試](../../tests/workspace-navigation.test.ts)，再用桌面與手機寬度開啟 demo 連結，確認選單與畫面顯示同一個 repo。 |
| 新增看板可讀的 repo 資料 | [repository-guide.ts](../../src/lib/repository-guide.ts)、[guide-model.ts](../../src/lib/guide-model.ts)、[共用讀取 hook](../../src/lib/use-repository-documents.ts) | 用 [GitHub 讀取測試](../../tests/github.test.ts) 涵蓋資料存在、缺少及格式錯誤，再檢查專案流程頁和卡片詳情。 |
| 調整新 repo 的初始內容 | [建立器](../../starter/create.py)、[共用模板](../../starter/common/)、[初始 commit 檢查](../../starter/verify-repo.ts.in) | 分別建立 library 和 web-app，檢查根 commit；抽掉一個必要檔案後再次測試 staged 檢查。 |

[project.json](../../project.json) 列出本專案的驗證指令。[RepoTrail workflow](../../.repotrail/workflow.json) 保留模組關係及註解的來源位置；修改上述程式流程後執行 `codegraph sync` 更新快照。
