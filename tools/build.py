# -*- coding: utf-8 -*-
"""Builds app/data/content.js from content/*.md.

Source format:
  ::chapter id=.. title=".." sub=".."
  ::lesson id=.. title=".." sub=".."   (markdown body follows)
  ::quiz      lines: "? prompt" / "+ correct" / "- wrong" / "> explanation"
  ::cards     lines: "Q: .." / "A: .."
  ::case      lines: F: / C+: / C-: / A+: / A-: / W:
  ::exampool chapter=..   (quiz-format questions used only in the exam)
"""
import json, re, os, sys, markdown

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILES = ['ch1.md', 'ch2.md', 'ch3.md', 'ch4.md', 'ch5.md']
ATTR = re.compile(r'(\w+)=(?:"([^"]*)"|(\S+))')


def attrs(s):
    return {m.group(1): m.group(2) if m.group(2) is not None else m.group(3) for m in ATTR.finditer(s)}


def bq_class(m):
    inner = m.group(1)
    t = re.sub(r'<[^>]+>', '', inner).strip()
    c = 'note'
    for k, v in (('🧩', 'ex'), ('⚠', 'warn'), ('🧠', 'mem'), ('⭐', 'star'), ('💡', 'idea'), ('📌', 'pin'), ('🔗', 'link'), ('💊', 'pharm')):
        if t.startswith(k):
            c = v
            break
    return f'<blockquote class="{c}">{inner}</blockquote>'


def md(text):
    h = markdown.markdown(text, extensions=['tables', 'fenced_code'])
    h = re.sub(r'<blockquote>(.*?)</blockquote>', bq_class, h, flags=re.S)
    h = h.replace('<table>', '<div class="tw"><table>').replace('</table>', '</table></div>')
    return h


def inline(text):
    return re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', text)


def parse_quiz(lines, where):
    qs, cur = [], None
    for ln in lines:
        if not ln.strip():
            continue
        tag, body = ln[:2], ln[2:].strip()
        if tag == '? ':
            cur = {'q': inline(body), 'o': [], 'a': None, 'e': ''}
            qs.append(cur)
        elif tag in ('+ ', '- '):
            if tag == '+ ':
                if cur['a'] is not None:
                    sys.exit(f'two correct answers in {where}: {cur["q"]}')
                cur['a'] = len(cur['o'])
            cur['o'].append(inline(body))
        elif tag == '> ':
            cur['e'] = inline(body)
        else:
            sys.exit(f'bad quiz line in {where}: {ln!r}')
    for q in qs:
        if q['a'] is None or len(q['o']) < 2:
            sys.exit(f'quiz question without answer in {where}: {q["q"]}')
    return qs


def parse_cards(lines, where):
    cards, q = [], None
    for ln in lines:
        if ln.startswith('Q: '):
            q = ln[3:].strip()
        elif ln.startswith('A: '):
            cards.append({'f': inline(q), 'b': inline(ln[3:].strip())})
            q = None
        elif ln.strip():
            sys.exit(f'bad card line in {where}: {ln!r}')
    return cards


def parse_case(lines, where):
    c = {'f': '', 'c': [], 'ca': 0, 'a': [], 'aa': 0, 'w': ''}
    for ln in lines:
        if not ln.strip():
            continue
        k, v = ln.split(':', 1)
        v = inline(v.strip())
        if k == 'F': c['f'] = v
        elif k == 'C+': c['ca'] = len(c['c']); c['c'].append(v)
        elif k == 'C-': c['c'].append(v)
        elif k == 'A+': c['aa'] = len(c['a']); c['a'].append(v)
        elif k == 'A-': c['a'].append(v)
        elif k == 'W': c['w'] = v
        else: sys.exit(f'bad case line in {where}: {ln!r}')
    if len(c['c']) < 2 or len(c['a']) < 2 or not c['f']:
        sys.exit(f'incomplete case in {where}')
    return c


def build():
    chapters, lessons_by_id = [], {}
    exampool = []
    for fn in FILES:
        text = open(os.path.join(ROOT, 'content', fn), encoding='utf-8').read()
        blocks = re.split(r'^::(\w+)(.*)$', text, flags=re.M)
        # blocks: [pre, kind, attrs, body, kind, attrs, body, ...]
        ch, lesson = None, None
        for i in range(1, len(blocks), 3):
            kind, at, body = blocks[i], attrs(blocks[i + 1]), blocks[i + 2]
            lines = body.strip('\n').split('\n')
            where = f'{fn}:{lesson["id"] if lesson else "?"}'
            if kind == 'chapter':
                ch = {'id': at['id'], 'title': at['title'], 'sub': at.get('sub', ''), 'lessons': []}
                chapters.append(ch)
                lesson = None
            elif kind == 'lesson':
                lesson = {'id': at['id'], 'title': at['title'], 'sub': at.get('sub', ''), 'ch': ch['id'],
                          'html': md(body), 'quiz': [], 'cards': [], 'cases': []}
                ch['lessons'].append(lesson)
                lessons_by_id[lesson['id']] = lesson
            elif kind == 'quiz':
                lesson['quiz'] += parse_quiz(lines, where)
            elif kind == 'cards':
                lesson['cards'] += parse_cards(lines, where)
            elif kind == 'case':
                lesson['cases'].append(parse_case(lines, where))
            elif kind == 'exampool':
                for q in parse_quiz(lines, f'{fn}:exampool'):
                    q['ch'] = at['chapter']
                    exampool.append(q)
            else:
                sys.exit(f'unknown block ::{kind} in {fn}')
    # stable ids
    for ch in chapters:
        for l in ch['lessons']:
            for n, q in enumerate(l['quiz']): q['id'] = f"{l['id']}q{n}"
            for n, c in enumerate(l['cards']): c['id'] = f"{l['id']}k{n}"
            for n, c in enumerate(l['cases']): c['id'] = f"{l['id']}c{n}"
    for n, q in enumerate(exampool): q['id'] = f'x{n}'
    data = {'version': 1, 'chapters': chapters, 'exampool': exampool}
    out = os.path.join(ROOT, 'app', 'data')
    os.makedirs(out, exist_ok=True)
    js = 'window.APP_DATA=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(os.path.join(out, 'content.js'), 'w', encoding='utf-8').write(js)
    nl = sum(len(c['lessons']) for c in chapters)
    nq = sum(len(l['quiz']) for c in chapters for l in c['lessons'])
    nk = sum(len(l['cards']) for c in chapters for l in c['lessons'])
    nc = sum(len(l['cases']) for c in chapters for l in c['lessons'])
    print(f'chapters={len(chapters)} lessons={nl} quiz={nq} cards={nk} cases={nc} exampool={len(exampool)} size={len(js)//1024}KB')


if __name__ == '__main__':
    build()
