import json, re
src = json.load(open('/tmp/claude-0/-home-claude/2c59c707-661a-51db-bc24-d87db9e69f28/scratchpad/ch2s/src.json', encoding='utf-8'))
extra = open('content/ch2_extra.md', encoding='utf-8').read()
ex = {}
for blk in re.split(r'^@', extra, flags=re.M):
    if not blk.strip(): continue
    lid, body = blk.split('\n', 1); ex[lid.strip()] = body
subs = ['معاملة أبو أحمد', 'سالم المتقاعد والطبيب', 'كمين هيئة النزاهة', 'أمين الصندوق وموظف الاستعلامات', 'رامي وحقيبة المطار', 'المهندس الشريك ومراقب العمال']
titles = ['ما هي الرشوة؟ (307، 313)', 'الموظف والاختصاص (307، 308)', 'القصد والعقوبة والإعفاء (310 – 314)', 'الاختلاس (315)', 'الاستيلاء والانتفاع المؤقت (316، 335)', 'الإضرار والانتفاع (318 – 320) وخلاصة الفصل']
out = ['::chapter id=c2 title="الفصل الثاني: الجرائم المخلة بواجبات الوظيفة" sub="الرشوة، والاختلاس، والاستيلاء، والانتفاع"\n']
for i, e in enumerate(src['eps']):
    e = re.split(r'\n## 📝 اختبر نفسك', e)[0].rstrip().rstrip('-').rstrip()
    body = e.split('\n', 1)[1].lstrip()
    body = re.sub(r'^## "[^"]+"[^\n]*\n', '', body, count=1)
    lid = f'c2l{i+1}'
    out.append(f'::lesson id={lid} title="{titles[i]}" sub="{subs[i]}"\n\n{body}\n')
    out.append('::quiz')
    for q in src['quizzes'][i]['questions']:
        out.append('? ' + q['prompt'])
        for o in q['options']:
            out.append(('+ ' if o['id'] == q['correct_option_id'] else '- ') + o['text'])
        out.append('> ' + q['explanation'])
    out.append('\n' + ex[lid].strip() + '\n')
# the two 17-question exams go to an exam-only pool
out.append('::exampool chapter=c2')
for qi in (6, 7):
    for q in src['quizzes'][qi]['questions']:
        out.append('? ' + q['prompt'])
        for o in q['options']:
            out.append(('+ ' if o['id'] == q['correct_option_id'] else '- ') + o['text'])
        out.append('> ' + q['explanation'])
open('content/ch2.md', 'w', encoding='utf-8').write('\n'.join(out) + '\n')
print('ok')
