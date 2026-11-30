# 关系棱镜 Relationship Prism

一面照见你们关系的棱镜：MBTI 恋爱人格 × 关系循环自测网站。

纯静态站点（HTML + CSS + 原生 JS），无构建步骤、无后端依赖，断网也能用。

## 本地预览

双击 `index.html` 即可打开；或在根目录起一个本地服务：

```bash
python3 -m http.server 4399
```

然后访问 http://127.0.0.1:4399

## 页面

| 文件 | 内容 |
| --- | --- |
| index.html | 首页 |
| quiz.html / quiz-pro.html | 简单版（22 题）/ 精研版（58 题）答题 |
| pattern.html | 关系规律（3–5 段片段 → 循环判定） |
| report.html | 个人报告（三段关系版图 · 人格棱镜 · 分享卡） |
| pair.html | 双人合盘 |
| theater.html | 循环剧场 |
| evidence.html | 证据室：66 题、192 选项、229 条维度加权、30 条文献逐条摊开，统计数字由页面代码现场计算 |
| assurance.html | 隐私自证 + 质量报告（可当场请求列表、存储清单、一键清空） |

## 工具脚本（不参与站点运行）

| 文件 | 用途 |
| --- | --- |
| `tools/offline-tests.js` | 12 项离线层检查（1 项沙箱自检 + 11 项行为断言），整段粘进站点任意页面的 Console 即可复跑，测的是本仓库 `sw.js` 本体 |
| `tools/build-offline-demo.sh` | 构建断网演示包（复制站点 + 两个双击启动脚本 + 使用说明 + 打包） |
| `tools/build-evidence-refs.py` | 从文献清单生成 `js/evidence-refs.js`（证据室数据） |
| `tools/pixel-contrast.py` | 从截图按字形像素取样算局部对比度（无障碍审计的像素口径） |
| `tools/a11y-scan.js` | 解析式无障碍/对比度复扫：起无头 Chrome 跑遍 9 页，量控件可访问名、文字节点、WCAG AA 比值，输出 `qa/a11y-scan.json` |
| `tools/a11y-measure.js` | 上面那套页面内量测函数（按 CSS 绘制顺序合成背景栈、区分最不利角与常规档） |
| `tools/pixel-scan.js` | 像素口径批量取样：把 `qa/a11y-scan.json` 里解析式判不了的叠图节点逐个截图取样，输出 `qa/pixel-scan.json` |
| `tools/offline-live.js` | 真杀源站的断源回归（冷 profile，逐页确认离线标记与正文渲染） |
| `tools/offline-suite-run.js` | 用 CDP 把 `offline-tests.js` 注进真页面跑，输出 `qa/offline-runner.json` |
| `tools/design-audit.js` / `tools/cdp_eval.js` | 版式与运行时抽查（横向溢出、字体/图片是否真的生效） |
| `tools/cdp_shot.js` | 截图辅助脚本 |

`qa/` 放这些脚本的输出 JSON，是自证页里那些数字的原始读数。注意：无头浏览器的截图在首屏弹层未关闭时会把弹层底下的正文一起截进去（量出 1.5–1.8:1 这种假值），`preserve-3d`／视差层的软件光栅也会糊掉笔画——**像素口径的结论要在真实浏览器里复核**，无头读数只作指示。

## 协作约定

- 直接在 main 上改，或开分支提 PR；改完用浏览器把全流程过一遍再提交。
- `sw.js` 里有离线缓存版本号（`CACHE`），改了静态资源记得把它 +1，否则老用户会看到旧版本。
- 分享卡 / 链接里不放用户答题原文，敏感数据只存本地。

## 线上地址

https://relationship-prism-7p862yn8q17.qoder.zone
