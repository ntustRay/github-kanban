# {{name}} 專案架構

{{description}}

## 程式入口

從 [{{entry}}](../../{{entry}}) 開始。{{flow}} [入口測試](../../src/index.test.ts) 驗證第一個可觀察行為。修改入口時，同步檢查 [project.json](../../project.json) 的路徑、用途與驗證指令。

## 從修改到驗收

1. 在 [TODO.md](../../TODO.md) 描述第一個要交付的行為，在入口或其呼叫的模組完成實作。
2. 執行 `bun test` 和 `bun run build`。流程異動後執行 `codegraph sync`，檢查 [RepoTrail 快照](../../.repotrail/workflow.json)。
3. [驗證 workflow](../../.github/workflows/verify.yml) 在 push、pull request 檢查根 commit 與目前 commit 的必要檔案，並執行測試與 build。新增模組時，在這裡補上它的職責、呼叫入口和驗證方式。
