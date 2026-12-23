# halfer 的工具箱 · 个人 HTML 工具站

个人 HTML 工具站的**发布页**（入口页）。同一套静态页面部署在两个地方：

| 部署点 | 地址 | 工具清单来源 |
| --- | --- | --- |
| 局域网 · .12 小服务器（hinas，nginx :8080） | <http://192.168.1.12:8080/> | 实时读取 `tools/manifest.json`（自动收录） |
| 外网 · GitHub Pages | <https://halfer-yan.github.io/my101projects66/> | 读取 `data/tools.json` 目录快照 |

- 局域网版：卡片可点，直接打开 `tools/<工具名>/index.html`；保留「外网访问 / NAS 文件管理 / 简易浏览 / 设备信息」快捷入口。
- 外网版：只展示**精选目录**——未隐藏的工具标注「仅局域网」，点击提示局域网地址，不暴露工具本体；配置在 `web_links` 里的工具直接跳转独立产品主页（如 Nagi辞書）。
- 页面自动识别宿主（`*.github.io` 走外网模式，其它走局域网模式），本地调试可用 `?env=github` / `?env=lan` 强制切换。
- 独立产品主页：Nagi辞書 → <https://halfer-yan.github.io/nagi-dict/>（独立仓库 `halfer-yan/nagi-dict`）。

## 目录结构

```
index.html              发布页
assets/style.css        样式（含深色模式）
assets/hub.js           清单加载、搜索、标签筛选、外网卡片提示
data/meta.json          展示配置：标签、置顶、外网隐藏
data/tools.json         外网用的工具目录快照（由脚本从 .12 拉取）
scripts/sync_catalog.py 拉取 .12 的 manifest → data/tools.json
scripts/deploy_lan.sh   把发布页本体部署到 .12 的 /var/www/wky
```

## 日常发布

- **新增/更新工具（局域网）**：把含 `index.html` 的文件夹丢进 SMB 共享 `downloads`（`\\192.168.1.12\downloads`），约 3 分钟自动上线，卡片自动出现在本页（由 .12 上的 `sync_tools.py` 负责）。
- **归类/标签**：编辑 `data/meta.json` 的 `tags`（键是工具文件夹名）。`pinned` 可置顶。
- **外网收敛**：`web_hidden` 里的工具不对外展示——`sync_catalog.py` 同步时会直接剔除，既不出现在页面，也不写进 `tools.json`。`web_links` 可把某个工具（如 `nagi-dict`）的外网卡片改成直链独立产品主页。
- **同步外网目录**：`python3 scripts/sync_catalog.py` 拉取最新清单写 `data/tools.json`，再 `git commit && git push`，GitHub Pages 自动更新。
- **更新发布页本身**：改 `index.html` / `assets/*` 后 —— 局域网 `HINAS_PASS='密码' ./scripts/deploy_lan.sh`；外网 `git push`。

## 历史

改造前的「榕欧工坊」落地页已归档在 git 标签 `legacy/rongo-workshop`（`git checkout legacy/rongo-workshop` 可取回）。
