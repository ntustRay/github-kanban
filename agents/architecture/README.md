# GitHub Kanban 專案架構

每張卡片對應一個 GitHub repository。同一個 repo 的文件來自 GitHub，個人狀態和備註則依登入者儲存在 Neon。修改功能時先確認哪一邊擁有該資料。

## 看板如何組成

1. [board API](../../src/app/api/board/route.ts) 的 GET 讀取目前使用者的卡片。按下同步會呼叫 POST，再由 [syncBoard](../../src/lib/board.ts) 取得可存取的 repo，依 GitHub ID 更新基本資料。同步後要保留手動設定的狀態、優先級、標籤與排序。
2. 開啟卡片時，[Detail](../../src/components/detail.tsx) 請求 [documents API](../../src/app/api/board/%5BrepoId%5D/documents/route.ts)。API 驗證使用者和 repo 存取權，再分別呼叫 [documents](../../src/lib/github.ts) 和 [repositoryGuide](../../src/lib/repository-guide.ts)。前者讀 Markdown，後者解析 project.json、RepoTrail 快照和 Actions YAML。
3. 編輯看板狀態時，[updateCard](../../src/lib/board.ts) 檢查使用者與卡片版本後寫入 Neon。repo 內容維持唯讀。若有版本衝突，應重新取得卡片再合併修改。

## 常見修改

| 需求 | 從哪裡開始 | 如何驗證 |
| --- | --- | --- |
| 新增卡片可讀的資料 | [repository-guide.ts](../../src/lib/repository-guide.ts)、[guide-model.ts](../../src/lib/guide-model.ts)，再接上 [Detail](../../src/components/detail.tsx) | 用 [GitHub 讀取測試](../../tests/github.test.ts) 覆蓋資料存在、缺少及格式錯誤。 |
| 調整新 repo 的初始內容 | [建立器](../../starter/create.py)、[共用模板](../../starter/common/)、[初始 commit 檢查](../../starter/verify-repo.ts.in) | 分別建立 library 和 web-app，檢查根 commit；抽掉一個必要檔案後再次測試 staged 檢查。 |

[project.json](../../project.json) 列出本專案的驗證指令。[RepoTrail workflow](../../.repotrail/workflow.json) 保留模組關係及註解的來源位置；修改上述程式流程後執行 `codegraph sync` 更新快照。
