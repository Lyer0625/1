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
| quiz.html / quiz-pro.html | 简单版 / 精研版答题 |
| report.html | 个人报告 |
| pattern.html | 关系规律 |
| pair.html | 关系版图（恋人 / 家人 / 挚友） |
| theater.html | 循环剧场 |
| assurance.html | 隐私自证 |

## 协作约定

- 直接在 main 上改，或开分支提 PR；改完用浏览器把全流程过一遍再提交。
- `sw.js` 里有离线缓存版本号（`CACHE`），改了静态资源记得把它 +1，否则老用户会看到旧版本。
- 分享卡 / 链接里不放用户答题原文，敏感数据只存本地。

## 线上地址

https://relationship-prism-lc1fbaicwy9.qoder.zone
