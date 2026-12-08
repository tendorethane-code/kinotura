"""Compare Kinotura's layout (tools/dump-layout.ts JSON) with a reference PDF, line by line.

python3 tools/compare_pdf.py reference.pdf layout.json --skip 2
--skip: number of leading PDF pages to ignore (title pages).
Lines are matched by text; a line counts as matching when page, line number and x agree, one to one
(each Kinotura line matches at most one reference line).
"""
import argparse, html, json, re, subprocess

def pdf_lines(pdf, skip):
    out = subprocess.run(['pdftotext', '-bbox-layout', pdf, '-'], capture_output=True, text=True).stdout
    pages = []
    for pg in out.split('<page ')[1:][skip:]:
        lines = []
        for m in re.finditer(r'<line xMin="([\d.]+)" yMin="([\d.]+)"[^>]*>(.*?)</line>', pg, re.S):
            line = round((float(m.group(2)) - 72) / 12)
            if line < 0:  # page number in the header
                continue
            # Scene numbers sit in the margins (left of 1.3in, right of 7.3in): not part of the text.
            words = [(float(x) / 72, html.unescape(w)) for x, w in re.findall(r'<word xMin="([\d.]+)"[^>]*>([^<]*)</word>', m.group(3))]
            words = [(x, w) for x, w in words if 1.3 <= x < 7.3]
            if not words:
                continue
            lines.append({'line': line, 'x': words[0][0], 'text': ' '.join(w for _, w in words)})
        lines.sort(key=lambda l: l['line'])
        pages.append(lines)
    return pages

def norm(t):
    return re.sub(r'\s+', ' ', t).strip()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('pdf'); ap.add_argument('layout'); ap.add_argument('--skip', type=int, default=0)
    ap.add_argument('--show', type=int, default=8)
    a = ap.parse_args()
    ref = pdf_lines(a.pdf, a.skip)
    ours = json.load(open(a.layout))
    print(f'pages: reference {len(ref)}, kinotura {len(ours)}')
    total = same = 0
    shown = 0
    for pi in range(max(len(ref), len(ours))):
        r = ref[pi] if pi < len(ref) else []
        o = ours[pi] if pi < len(ours) else []
        first_r = norm(r[0]['text'])[:40] if r else '-'
        first_o = norm(o[0]['text'])[:40] if o else '-'
        mark = '  ' if first_r == first_o else '!!'
        print(f'{mark} p{pi+1:>2} lines ref={len(r):>2} kin={len(o):>2} | ref starts: {first_r!r} | kin starts: {first_o!r}')
        omap = {}
        for l in o:
            omap.setdefault(norm(l['text']), []).append(l)
        for l in r:
            total += 1
            cands = omap.get(norm(l['text']), [])
            # One-to-one: a Kinotura line can match only one reference line.
            hit = next((c for c in cands if not c.get('used') and c['line'] == l['line'] and abs(c['x'] - l['x']) < 0.12), None)
            if hit:
                hit['used'] = True
                same += 1
            elif shown < a.show:
                shown += 1
                where = ', '.join(f"L{c['line']} x{c['x']:.2f}" for c in cands) or 'not on this page'
                print(f"     ref L{l['line']} x{l['x']:.2f} {norm(l['text'])[:50]!r} -> kinotura: {where}")
    print(f'lines matching exactly (page, line, x): {same}/{total} = {100*same/max(total,1):.1f}%')

main()
