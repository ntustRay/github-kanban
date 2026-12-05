"""Create an agent-ready Bun repository with RepoTrail and a validated first commit."""
import argparse
import json
from pathlib import Path
import re
import shutil
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent


def write(directory, path, content):
    target = directory / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding="utf-8", newline="\n")


def create(directory, kind, description):
    name = directory.name
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", name):
        raise ValueError("Use a lowercase repository name with letters, numbers or hyphens.")
    if directory.exists():
        raise ValueError(f"Target already exists: {directory}")
    for exe in ("git", "bun", "codegraph", "repotrail"):
        if not shutil.which(exe):
            raise ValueError(f"Missing {exe} on PATH.")
    status = subprocess.check_output(["repotrail", "status"], text=True)
    if json.loads(status).get("enabled") is not True:
        raise ValueError("Run repotrail enable for the CodeGraph runtime first.")
    directory.mkdir(parents=True)
    def run(*args):
        subprocess.run(args, cwd=directory, check=True)

    is_web = kind == "web-app"
    entry = "src/index.html" if is_web else "src/index.ts"
    purpose = "網站首頁" if is_web else "套件公開 API"
    scripts = {"test": "bun test", "build": f"bun build {entry} --outdir dist"}
    if is_web:
        scripts["dev"] = "bun --hot src/index.html"
    manifest = {"schemaVersion": 1, "kind": kind, "entrypoints": [{"path": entry, "purpose": purpose},
                {"path": "agents/architecture/README.md", "purpose": "專案架構與修改流程"}],
                "commands": {"test": "bun test", "build": "bun run build"}}
    manifest["workflows"] = [{
        "id": "open-homepage" if is_web else "import-library",
        "title": "啟動並顯示首頁" if is_web else "從套件名稱匯入公開 API",
        "steps": [
            {"label": "啟動 Bun 開發伺服器" if is_web else "依 exports 找到套件入口", "path": "package.json"},
            {"label": "瀏覽器載入首頁並顯示專案名稱" if is_web else "從模組取得 projectName", "path": entry},
        ],
    }]
    pkg = {"name": name, "version": "0.1.0", "private": True, "type": "module",
           "packageManager": "bun@1.4.4", "scripts": scripts, "devDependencies": {"zod":"4.6.7"}}
    if not is_web:
        pkg["exports"] = "./src/index.ts"
    write(directory, "project.json", json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
    write(directory, "package.json", json.dumps(pkg, indent=2) + "\n")
    values = {"name": name, "description": description, "start": "bun run dev" if is_web else "bun test"}
    values["entry"] = entry
    values["flow"] = ("瀏覽器載入 HTML，頁面的標題與主內容由此檔提供。" if is_web
                      else "消費端透過 package.json 的 exports 匯入此模組，公開名稱由此處匯出。")
    common = HERE / "common"
    for template in sorted(common.rglob("*")):
        if template.is_file():
            content = template.read_text(encoding="utf-8")
            content = re.sub(r"\{\{(name|description|start|entry|flow)\}\}", lambda match: values[match[1]], content)
            write(directory, template.relative_to(common), content)
    if is_web:
        write(directory, entry, f'<!doctype html>\n<html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{name}</title><main><h1>{name}</h1></main></html>\n')
        test = f'import {{ expect, test }} from "bun:test";\ntest("首頁顯示專案名稱", async () => {{ expect(await Bun.file("src/index.html").text()).toContain("<h1>{name}</h1>"); }});\n'
    else:
        write(directory, entry, f'export const projectName = "{name}";\n')
        test = f'import {{ expect, test }} from "bun:test";\nimport {{ projectName }} from "./index";\ntest("公開入口", () => expect(projectName).toBe("{name}"));\n'
    write(directory, "src/index.test.ts", test)
    write(directory, ".github/workflows/verify.yml", (HERE / "verify.yml").read_text(encoding="utf-8"))
    for filename in ("project.ts", "trail.ts"):
        write(directory, "scripts/" + filename, (ROOT / "src/lib" / filename).read_text(encoding="utf-8"))
    write(directory, "scripts/verify-repo.ts", (HERE / "verify-repo.ts.in").read_text(encoding="utf-8"))
    (directory / ".githooks/pre-commit").chmod(0o755)
    run("git","init","-b","main")
    run("git","config","--local","core.hooksPath",".githooks")
    run("bun","install")
    run("bun","test")
    run("bun","run","build")
    run("codegraph","init","--yes","--local-only",".")
    if not (directory / ".repotrail/workflow.json").is_file():
        raise ValueError("RepoTrail did not export .repotrail/workflow.json. Enable a version supporting publishWorkflow, then run codegraph sync.")
    run("git","add","--all")
    run("git","update-index","--chmod=+x",".githooks/pre-commit")
    run("bun","scripts/verify-repo.ts","--staged")
    run("git","commit","-m","Initialize project guide, RepoTrail and CI")
    print(f"Created {directory} ({kind}) with a verified first commit.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--kind", required=True, choices=["web-app", "library"])
    parser.add_argument("--description", required=True)
    opts = parser.parse_args()
    try:
        if not opts.description.strip():
            raise ValueError("A project description is required.")
        create(opts.directory.resolve(), opts.kind, opts.description.strip())
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"{error}\n")
