#!/usr/bin/env python3
"""拉取局域网 .12 的 tools/manifest.json，生成 GitHub Pages 用的目录快照 data/tools.json。

用法：
    python3 scripts/sync_catalog.py                      # 从默认局域网地址拉取
    HINAS_MANIFEST=/path/to/manifest.json python3 scripts/sync_catalog.py

只写 data/tools.json；标签/隐藏/置顶等展示配置在 data/meta.json 里，脚本会读取其中的
web_hidden，把不想公开的工具从快照里剔除（外网页既不展示、也不下发这些条目）。
"""
import json
import os
import sys
import urllib.request
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_URL = "http://192.168.1.12:8080/tools/manifest.json"
OUT = ROOT / "data" / "tools.json"
META = ROOT / "data" / "meta.json"


def load_hidden():
    try:
        meta = json.loads(META.read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return set()
    return set(meta.get("web_hidden") or [])


def load(src):
    if os.path.isfile(src):
        return json.loads(Path(src).read_text(encoding="utf-8"))
    req = urllib.request.Request(src, headers={"Cache-Control": "no-cache"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def tool_id(file_name):
    first = str(file_name or "").split("/")[0]
    if first.lower().endswith(".html"):
        first = first[:-5]
    return first


def main():
    src = os.environ.get("HINAS_MANIFEST", DEFAULT_URL)
    try:
        data = load(src)
    except Exception as exc:  # noqa: BLE001
        sys.exit("拉取失败：%s（%s）" % (exc, src))

    hidden = load_hidden()
    tools = []
    skipped = 0
    for item in data.get("tools", []):
        file_name = item.get("file", "")
        tid = tool_id(file_name)
        if tid in hidden:
            skipped += 1
            continue
        tools.append({
            "id": tid,
            "name": item.get("name") or tid,
            "file": file_name,
            "icon": item.get("icon") or "🧩",
            "desc": item.get("desc") or "",
        })

    out = {
        "updated": data.get("updated") or datetime.now().strftime("%Y-%m-%d %H:%M"),
        "tools": tools,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("写入 %s：%d 个公开工具（隐藏 %d 个，updated=%s）" % (
        OUT.relative_to(ROOT), len(tools), skipped, out["updated"]))


if __name__ == "__main__":
    main()
