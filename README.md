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
| `tools/cdp_shot.js` | 截图辅助脚本 |

## 协作约定

- 直接在 main 上改，或开分支提 PR；改完用浏览器把全流程过一遍再提交。
- `sw.js` 里有离线缓存版本号（`CACHE`），改了静态资源记得把它 +1，否则老用户会看到旧版本。
- 分享卡 / 链接里不放用户答题原文，敏感数据只存本地。

## 线上地址

https://relationship-prism-lc1fbaicwy9.qoder.zone
