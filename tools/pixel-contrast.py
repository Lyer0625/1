#!/usr/bin/env python3
"""关系棱镜 · 首屏叠图文字的截图像素取样（对比度实测）

用法：
  python3 tools/pixel-contrast.py <png截图> '<元素JSON>' <dpr>
元素 JSON = [{"tag":"h1","color":[51,38,61],"fs":33,"fw":"900","x":16,"y":182,"w":553,"h":83}, ...]
坐标是 CSS 像素、相对视口（截图也必须是同尺寸视口截图）。

思路：只数「字形像素」——在元素方框内找与文字色足够接近的像素，
对每个字形像素取它上下左右 3~4px 的一圈邻居（排除仍像字色的），
以邻居亮度中位数作为该点的局部背景色，算 WCAG 对比度；最后给全片的
min / p5 / median。阈值：大字（≥24px，或 ≥18.66px 且 ≥700）3:1，其余 4.5:1。
判定用 median（这一片字实际压在什么颜色上），min/p5 一并给出以便复核。
"""
import sys, json, zlib, struct, math

def load_png(path):
    data = open(path, 'rb').read()
    assert data[:8] == b'\x89PNG\r\n\x1a\n', 'not a PNG'
    pos, idat = 8, b''
    w = h = colort = None
    while pos < len(data):
        ln = struct.unpack('>I', data[pos:pos+4])[0]
        typ = data[pos+4:pos+8]
        chunk = data[pos+8:pos+8+ln]
        if typ == b'IHDR':
            w, h, bitdepth, colort = struct.unpack('>IIBB', chunk[:10])
        elif typ == b'IDAT':
            idat += chunk
        elif typ == b'IEND':
            break
        pos += 12 + ln
    raw = zlib.decompress(idat)
    ch = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[colort]
    stride = w * ch
    def paeth(a, b, c):
        p = a + b - c
        pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
        return a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
    lines, prev, o = [], bytearray(stride), 0
    for _ in range(h):
        f = raw[o]; o += 1
        line = bytearray(raw[o:o+stride]); o += stride
        if f == 1:
            for i in range(ch, stride):
                line[i] = (line[i] + line[i-ch]) & 255
        elif f == 2:
            for i in range(stride):
                line[i] = (line[i] + prev[i]) & 255
        elif f == 3:
            for i in range(stride):
                a = line[i-ch] if i >= ch else 0
                line[i] = (line[i] + ((a + prev[i]) >> 1)) & 255
        elif f == 4:
            for i in range(stride):
                a = line[i-ch] if i >= ch else 0
                c = prev[i-ch] if i >= ch else 0
                line[i] = (line[i] + paeth(a, prev[i], c)) & 255
        lines.append(line)
        prev = line
    return w, h, ch, lines

def lum(v):
    c = []
    for x in v[:3]:
        s = x / 255.0
        c.append(s / 12.92 if s <= 0.03928 else ((s + 0.055) / 1.055) ** 2.4)
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]

def ratio(a, b):
    l1, l2 = lum(a), lum(b)
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)

def dist(a, b):
    return math.sqrt(sum((p - q) ** 2 for p, q in zip(a, b)))

def main():
    path, payload = sys.argv[1], json.loads(sys.argv[2])
    dpr = float(sys.argv[3]) if len(sys.argv) > 3 else 2.0
    items = payload['items'] if isinstance(payload, dict) else payload
    w, h, ch, lines = load_png(path)
    def rgb(x, y):
        ln = lines[y]
        i = x * ch
        return (ln[i], ln[i+1], ln[i+2])
    results = []
    for it in items:
        col = tuple(it['color'])
        x0, y0 = int(it['x'] * dpr), int(it['y'] * dpr)
        x1, y1 = min(w, int((it['x'] + it['w']) * dpr)), min(h, int((it['y'] + it['h']) * dpr))
        glyphs = []
        for y in range(max(0, y0), y1):
            for x in range(max(0, x0), x1):
                if dist(rgb(x, y), col) < 60:
                    glyphs.append((x, y))
        if not glyphs:
            results.append({'tag': it['tag'], 'note': 'no glyph pixels'})
            continue
        step = max(1, len(glyphs) // 1500)
        rs = []
        for (x, y) in glyphs[::step]:
            ring = []
            for dy in (-4, -3, 3, 4):
                for dx in (-4, -3, 3, 4):
                    nx, ny = x + dx, y + dy
                    if nx < 0 or ny < 0 or nx >= w or ny >= h:
                        continue
                    p = rgb(nx, ny)
                    if dist(p, col) < 90:
                        continue
                    ring.append(p)
            if len(ring) < 4:
                continue
            # 局部背景 = 邻域中位数（按亮度）。取中位数而不是最暗值，
            # 是因为 CJK 字距只有 3~4px，环里很容易混进相邻笔画的抗锯齿像素；
            # 中位数代表「这一片字真正压在什么颜色上」。
            ring.sort(key=lum)
            local_bg = ring[len(ring) // 2]
            rs.append(ratio(col, local_bg))
        rs.sort()
        fs = float(it['fs'])
        fw = int(it.get('fw') or 400)
        big = fs >= 24 or (fs >= 18.66 and fw >= 700)
        lim = 3.0 if big else 4.5
        results.append({
            'tag': it['tag'], 'color': list(col), 'fs': fs, 'fw': fw,
            'threshold': lim, 'glyphPx': len(glyphs), 'measured': len(rs),
            'min': round(rs[0], 2), 'p5': round(rs[int(len(rs) * 0.05)], 2),
            'median': round(rs[len(rs) // 2], 2), 'pass': rs[int(len(rs) * 0.05)] >= lim,
        })
    print(json.dumps(results, ensure_ascii=False, indent=1))

if __name__ == '__main__':
    main()
