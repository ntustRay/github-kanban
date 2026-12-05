# {{name}}

## Project & Repository

{{description}}。從 project.json 的 entrypoints 找入口，下一個可交付項目在 TODO.md。模組職責與修改流程見[專案架構](agents/architecture/README.md)。

## Setup & Commands

使用 Bun，驗證指令見 project.json。

## Engineering Rules

保持入口與指令對應實作。修改流程後執行 codegraph sync，確認來源證據。

## Restricted Files

.codegraph 為本機索引。.repotrail/workflow.json 由 RepoTrail 產生。

## Validation & Delivery

執行測試與 build。全新 clone 執行 git config --local core.hooksPath .githooks 啟用 staged 檢查。
