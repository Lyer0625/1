#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
从 pitch/方法论与文献依据.md 的 §8 参考文献，生成站点里的 js/evidence-refs.js。

为什么要脚本而不是手抄：证据室里的每一条文献必须和方法论文档一字不差，
手抄一定会漂移。改完 md 再跑一次：

    python3 tools/build-evidence-refs.py

脚本只做结构解析（分组标题、编号条目、核实等级、DOI 链接），不改写任何文字；
md 里被标为【已删除】的条目不进站点，但会在计数里如实说明。
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'pitch', '方法论与文献依据.md')
OUT = os.path.join(ROOT, 'rough-site', 'js', 'evidence-refs.js')

ENTRY = re.compile(r'^(\d{1,2}[a-z]?)\.\s+(.*\S)\s*$')
GROUP = re.compile(r'^\*\*(.+?)\*\*$')
STATUS = re.compile(r'【([^】]+)】')
DOI = re.compile(r'https?://doi\.org/\S+')


def main():
    if not os.path.exists(SRC):
        sys.exit('找不到源文档：' + SRC)
    lines = open(SRC, encoding='utf-8').read().splitlines()

    try:
        start = next(i for i, l in enumerate(lines) if l.strip().startswith('## 8.'))
    except StopIteration:
        sys.exit('源文档里没有「## 8. 参考文献」这一节')

    groups, notes, deleted = [], [], []
    legend = ''
    current = {'title': '未分组', 'items': []}
    groups.append(current)
    pending = None
    in_notes = False

    for raw in lines[start + 1:]:
        line = raw.rstrip()
        if line.startswith('## '):
            break
        if not line.strip():
            continue
        if line.startswith('状态标注'):
            legend = line
            continue
        m = GROUP.match(line.strip())
        if m:
            current = {'title': m.group(1).strip(), 'items': []}
            groups.append(current)
            pending = None
            continue
        e = ENTRY.match(line.strip())
        if e:
            num, text = e.group(1), e.group(2).strip()
            if '已删除' in text:
                deleted.append({'n': num, 'text': text})
                pending = None
                continue
            pending = {'n': num, 'text': text}
            current['items'].append(pending)
            continue
        if line.startswith('*') and line.endswith('*') and not line.startswith('**'):
            notes.append(line.strip('* ').strip())
            in_notes = True
            pending = None
            continue
        if line.startswith('- '):
            notes.append(line[2:].strip())
            pending = None
            continue
        if pending is not None and not in_notes:
            pending['text'] += ' ' + line.strip()
        elif in_notes:
            notes[-1] = notes[-1] + ' ' + line.strip()

    groups = [g for g in groups if g['items']]
    total = sum(len(g['items']) for g in groups)
    for g in groups:
        for it in g['items']:
            st = STATUS.findall(it['text'])
            it['status'] = st[-1] if st else ''
            d = DOI.search(it['text'])
            it['doi'] = d.group(0).rstrip('，。） )') if d else ''

    payload = {
        'source': 'pitch/方法论与文献依据.md · §8 参考文献',
        'legend': legend,
        'groups': groups,
        'notes': notes,
        'deleted': deleted,
        'count': total,
        'verifiedDoi': sum(1 for g in groups for it in g['items'] if '已核实' in it['status']),
        'bibVerified': sum(1 for g in groups for it in g['items'] if it['status'].startswith('书目核实')),
    }

    body = json.dumps(payload, ensure_ascii=False, indent=1)
    out = (
        '/* 本文件由 tools/build-evidence-refs.py 自动生成，请勿手改。\n'
        ' * 数据源：pitch/方法论与文献依据.md 的 §8 参考文献（逐条原文，未改写）。\n'
        ' * 重新生成：python3 tools/build-evidence-refs.py\n'
        ' */\n'
        'window.RP_REFS = ' + body + ';\n'
    )
    open(OUT, 'w', encoding='utf-8').write(out)
    print('写入 %s' % OUT)
    print('分组 %d 个 / 条目 %d 条（另有已删除 %d 条不入站）' % (len(groups), total, len(deleted)))
    print('已核实 %d 条 / 书目核实 %d 条 / 无标注 %d 条' % (
        payload['verifiedDoi'], payload['bibVerified'],
        total - payload['verifiedDoi'] - payload['bibVerified']))
    print('文件大小 %d 字节' % os.path.getsize(OUT))


if __name__ == '__main__':
    main()
