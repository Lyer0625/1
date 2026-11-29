#!/bin/bash
# 关系棱镜 · 断网演示包构建脚本
# 用法：bash tools/build-offline-demo.sh
# 产物：offline-demo/（可直接双击 index.html 打开）+ relationship-prism-offline.zip
#
# 说明：站点本身是纯静态多页，没有构建步骤，所以这个脚本只做三件事：
#   1) 原样复制站点文件（排除 .git / .DS_Store / README.md / .gitignore）；
#   2) 生成两个双击即用的启动脚本（macOS .command / Windows .bat）；
#   3) 生成一页使用说明，并把整包压成 zip。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/rough-site"
OUT="$ROOT/offline-demo"
ZIP="$ROOT/relationship-prism-offline.zip"
PORT=8790

rm -rf "$OUT"
mkdir -p "$OUT/prism-site"
rsync -a --exclude '.git' --exclude '.DS_Store' --exclude 'README.md' --exclude '.gitignore' \
  "$SRC/" "$OUT/prism-site/"

# ---------- macOS 启动脚本 ----------
cat > "$OUT/start-mac.command" <<EOF
#!/bin/bash
cd "\$(dirname "\$0")/prism-site"
PORT=$PORT
echo ""
echo "  关系棱镜 · 本地演示服务器已启动"
echo "  地址： http://127.0.0.1:\$PORT/index.html"
echo "  关掉这个窗口就是停止服务器（Ctrl+C 也可以）。"
echo ""
(sleep 1; open "http://127.0.0.1:\$PORT/index.html") &
python3 -m http.server \$PORT --bind 127.0.0.1
EOF
chmod +x "$OUT/start-mac.command"

# ---------- Windows 启动脚本 ----------
cat > "$OUT/start-win.bat" <<EOF
@echo off
cd /d "%~dp0\prism-site"
echo 关系棱镜 · 本地演示服务器（端口 $PORT）
start "" "http://127.0.0.1:$PORT/index.html"
python -m http.server $PORT
EOF

SITE_COUNT="$(find "$OUT/prism-site" -type f ! -name '.DS_Store' | wc -l | tr -d ' ')"
SITE_BYTES="$(find "$OUT/prism-site" -type f ! -name '.DS_Store' -exec stat -f%z {} + | awk '{s+=$1} END {print s}')"
SITE_MB="$(awk -v b="$SITE_BYTES" 'BEGIN { printf "%.2f", b/1000000 }')"

# ---------- 使用说明 ----------
cat > "$OUT/README-offline.txt" <<EOF
关系棱镜 Relationship Prism · 断网演示包
==========================================

这个包里的东西和线上站点完全一致（同一份源码，未做任何删减），
不需要联网、不需要安装、不需要账号，测试结果只存在你自己电脑上。

【两种打开方式】

方式 A：完整体验（推荐演示前用）
  Mac：  双击 start-mac.command
        第一次如果提示“无法验证开发者”，右键 → 打开 → 打开 即可。
  Windows：双击 start-win.bat（需要先装 Python 3）
  浏览器会自动打开 http://127.0.0.1:$PORT/index.html
  这种方式下离线缓存（Service Worker）会正常工作，
  可以在开发者工具里把网络切成 Offline 再刷新，页面照常打开。

方式 B：最快（不想开服务器）
  直接双击prism-site/index.html。
  全部功能都能用：66 题测试、精研版、规律分析、关系版图、双人合盘、循环剧场、隐私自证、证据室。
  差别只有两点：
    1) 首屏棱镜用 2D 版画版本（3D 需要额外加载一个本地模块，浏览器不允许
       从 file:// 直接加载它，代码里已做降级，不会报错）；
    2) 离线缓存不生效（Service Worker 本身就不允许在 file:// 上注册）。

【演示时最省时间的路径】
  index.html → 首页的「先看示例报告」按钮（不用答题，直接出完整报告，
               报告页里 8 个模块和关系版图都是真的，只是数据是示例）
  要现场答也可以：22 题（10 道恋爱 + 12 道 MBTI），约 3 分钟。

【数据说明】
  所有结果存在这台电脑的浏览器本地存储里，键名前缀 love:。
  换浏览器 / 换电脑 / 清除浏览器数据 = 结果清空，没有任何服务器保存过它。
  想恢复出厂状态：浏览器控制台执行 localStorage.clear() 后刷新。

【校验包内文件是否被改动】
  站点共 $SITE_COUNT 个文件、约 $SITE_MB MB（这个数字由构建脚本现场数出来，不是手写的）；
  本包里另有 3 个演示用的辅助文件（两个启动脚本 + 这份说明）。
EOF

# ---------- 打包 ----------
rm -f "$ZIP"
(cd "$OUT" && zip -qrX "$ZIP" "prism-site" "README-offline.txt" "start-mac.command" "start-win.bat")

echo "---- 产物 ----"
echo "目录：$OUT"
echo "压缩包：$ZIP"
echo "站点文件数：$(find "$OUT/prism-site" -type f ! -name '.DS_Store' | wc -l | tr -d ' ')"
echo "站点体积：$(du -sh "$OUT/prism-site" | cut -f1)"
echo "压缩包体积：$(ls -l "$ZIP" | awk '{print $5}') 字节"
