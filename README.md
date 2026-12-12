# 同济组队广场 Tongji Team

<div align="center"><img alt="Tests: Node.js" src="https://img.shields.io/badge/tests-node%20--test-blue"> <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-green"> <img alt="Version: 1.0.0" src="https://img.shields.io/badge/version-1.0.0-lightgrey"> <img alt="Language: JavaScript" src="https://img.shields.io/badge/language-JavaScript-orange"></div>

[打开同济组队广场](https://team.hachile.org/)

[简体中文](https://team.hachile.org/) / [繁體中文](https://team.hachile.org/fz/) / [English](https://team.hachile.org/en/) / [日本語](https://team.hachile.org/ja/) / [한국어](https://team.hachile.org/ko/) / [Deutsch](https://team.hachile.org/de/) / [Français](https://team.hachile.org/fr/) / [Italiano](https://team.hachile.org/it/)

在页眉点击地球图标切换语言。八个版本共用队伍、申请和管理码，同一浏览器中的收藏也会保留。界面和组队模板会随语言切换，用户填写的内容保留原文。

`team.hachile.org` 是为同济学生设计的组队平台。竞赛、科研、大创、创业和课程作业都需要找队友。广场把项目目标、缺少的角色和报名时间放在一起，方便大家判断能否合作。

## 目录

- [找队友](#找队友)
- [管理码与隐私](#管理码与隐私)
- [本地运行](#本地运行)
- [项目结构](#项目结构)
- [接口](#接口)
- [部署](#部署)
- [参与开发](#参与开发)
- [许可证](#许可证)

## 找队友

| 场景 | 需要说明的内容 |
| --- | --- |
| 发布招募 | 项目目标、已有成员、还缺哪些角色、每周投入和截止日期 |
| 申请加入 | 想承担的任务、相关经验、能参加讨论的时间 |
| 管理队伍 | 处理申请，确认分工和剩余名额 |

例如，准备参加数学建模的同学可以把“缺一位队友”具体写成“已有两人负责建模和论文，还需要一位能用 Python 处理数据、周末可以参加模拟赛的同学”。

1. 在广场搜索项目或技能，按校区、类型或截止时间筛选。侧栏列出[同济活动日历](https://events.hachile.org/)中近期有报名安排的赛事，并提供[组队交流群](https://groups.hachile.org/)入口。
2. 点击「发布招募」从头填写，或从九个模板中选择一个修改。模板只提供写作参考。填写已有成员人数时包括队长，系统另行统计通过申请的新队友。发布后可复制链接发到群里。
3. 申请人从队伍详情提交昵称、申请说明和联系方式。队长在「我的组队」中审批。申请人可查看进度、撤回申请或退出队伍。
4. 报名截止日按北京时间计算。满员、过期或结束招募的项目不再显示在公开列表。队长可以编辑、结束或删除招募，删除时会一并删除关联申请。

## 管理码与隐私

这是学生自建平台，未核验校内身份。公开招募中请勿填写学号、手机号等个人信息。联系方式请单独填在专用字段，队长通过申请后，双方才能查看彼此的联系方式。申请说明只向申请人本人及队长展示。

首次发布或申请时，浏览器在本地生成随机管理码。请到「我的组队」保存管理码，换设备时在同一位置导入。任何持码人均能管理对应记录。若清除了浏览器数据且没有备份，将失去管理权限。

在[我的收藏](https://team.hachile.org/#saved)查看收藏的队伍和模板。访客收藏只保存在当前浏览器。登录 [UniGun](https://unigun.hachile.org/) 后，新收藏可跨设备同步，已有的本机收藏可手动导入。退出本站后会恢复显示访客收藏。同步仅使用队伍或模板编号，不上传管理码、申请内容和联系方式。登录账号不会授予队伍管理权限。

服务端在 D1 中保存管理码的 SHA-256 摘要。招募、申请和联系方式以明文保存，用于展示及通过申请后交换联系方式。截止日期只影响公开展示和申请资格，过期记录不会自动删除。不要把管理码发送给他人或附在问题报告中。

## 本地运行

使用 Node.js 24 或更新版本和 npm。在仓库根目录执行以下命令。

```sh
npm ci
npm run db:local
npm run dev
```

打开 [本地广场](http://127.0.0.1:8787/)。Wrangler 在同一个本地地址提供网页和 API。用两个独立的浏览器配置文件分别发布招募、申请加入，验证审批前后的联系方式。运行 `npm test` 可在内存 SQLite 上验证申请权限、名额、截止日期和输入校验，不会写入线上数据库。

本地联调账号时，在 `http://localhost:18787/` 启动 UniGun，再用以下命令启动本站并访问 `http://localhost:18792/#saved`。默认开发地址支持访客收藏。

```sh
npx wrangler dev --local --ip 127.0.0.1 --port 18792 --inspector-port 19792 --assets ./docs --var SITE_ORIGIN:same-origin
```

## 项目结构

| 路径 | 用途 |
| --- | --- |
| [docs/](docs/) | GitHub Pages 的发布目录，含首页、样式、插图和前端模块 |
| [docs/ideas.js](docs/ideas.js) | 各语言共用的模板编号、分类和人数 |
| [docs/locales/](docs/locales/) | 各语言的页面文案、表单、提示和模板内容 |
| [tools/index.template.html](tools/index.template.html) | 生成八个语言入口的共用页面模板 |
| [docs/i18n.js](docs/i18n.js) | 日期、分类、校区和接口错误提示的本地化 |
| [docs/options.js](docs/options.js) | 客户端与服务端共用的校区、分类及日期规则 |
| [worker/index.js](worker/index.js) | Cloudflare Worker 的 API 和访问控制 |
| [worker/migrations/](worker/migrations/) | D1 数据库表、索引和人数视图 |
| [wrangler.jsonc](wrangler.jsonc) | API 域名、允许的来源、D1 及写入限流绑定 |
| [tests/api.test.js](tests/api.test.js) | 通过 Node.js 内置测试工具执行的接口测试 |

## 接口

生产接口位于 `https://team-api.hachile.org`。写入请求须来自配置的站点来源，并携带 `Authorization: Bearer <管理码>`。提交数据使用 JSON。访问个人记录也需要该请求头。

| 方法 | 路径 | 操作 |
| --- | --- | --- |
| GET | `/api/teams` | 列出可申请的队伍 |
| GET | `/api/teams/:id` | 查看队伍详情，按身份返回申请信息 |
| GET | `/api/me` | 查看本人发布和申请的记录 |
| POST | `/api/teams` | 发布招募，客户端生成 UUID |
| PATCH / DELETE | `/api/teams/:id` | 编辑、结束、重新开放或删除招募 |
| POST | `/api/teams/:id/applications` | 申请加入 |
| PATCH / DELETE | `/api/applications/:id` | 队长审批，或由申请人撤回、退出 |

## 部署

自建实例请先将配置改为自己的域名、数据库和限流命名空间。登录 Cloudflare 后创建 D1，将数据库名称与 ID 写入 `wrangler.jsonc`，保留绑定名 `DB`。同步调整 `package.json` 的数据库命令、`docs/app.js` 的 API 地址、`docs/CNAME` 和首页规范网址。`SITE_ORIGIN` 填写前端来源，不带结尾斜杠。

```sh
npm run db:remote
npm run deploy
```

将 GitHub Pages 的发布源设为 `main` 分支的 `/docs`，配置对应的自定义域名并启用 HTTPS。修改页面模板或语言文件后，运行 `npm run build` 并提交生成的各版 `index.html`。自建实例的站点网址在 [tools/build.mjs](tools/build.mjs) 中配置。修改 Worker 或数据库结构后，需单独部署后端。

## 参与开发

提交前运行 `npm test`。调整表单或审批流程时，请同时检查窄屏排版和未通过申请时的联系方式可见性。演示时请使用本地数据库和虚构的联系方式。

## 许可证

本项目采用 [MIT 许可证](LICENSE)。
