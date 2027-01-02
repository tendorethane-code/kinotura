#!/usr/bin/env python3
"""Kinotura Tinta, the typeface of the script: Courier Prime (SIL OFL 1.1) a little heavier, with corners rounded as by ink.
Owner's choice, 2 Jan 2027 (docs/KEPUTUSAN.md 100). Every advance width stays what it was: pages never change.

Run after `npm ci`, only when the shape changes:  pip install fonttools brotli skia-pathops && python3 tools/tinta.py
"""
import os
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont, newTable
import pathops

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(ROOT, 'node_modules/@fontsource/courier-prime/files')
OUT = os.path.join(ROOT, 'src/fonts')
# How much every edge moves outward, in thousandths of an em. Bold less: its counters are small already.
GROW = {'400': 9, '700': 5}
FAMILY = 'Kinotura Tinta'


def outline(glyphs, name):
    rec = DecomposingRecordingPen(glyphs)
    glyphs[name].draw(rec)
    path = pathops.Path()
    rec.replay(path.getPen(glyphSet=glyphs))
    path.simplify(fix_winding=True)
    return path


def make(part, weight, style):
    stem = f'courier-prime-{part}-{weight}-{style}'
    font = TTFont(os.path.join(SRC, stem + '.woff'))
    glyphs = font.getGlyphSet()
    em = font['head'].unitsPerEm
    widths = {n: w for n, (w, _) in font['hmtx'].metrics.items()}
    grow = GROW[weight] * em / 1000
    new = {}
    for name in font.getGlyphOrder():
        path = outline(glyphs, name)
        if name != '.notdef' and len(list(path.segments)):
            edge = pathops.Path(path)
            edge.stroke(2 * grow, pathops.LineCap.ROUND_CAP, pathops.LineJoin.ROUND_JOIN, 4)
            path = pathops.op(path, edge, pathops.PathOp.UNION, fix_winding=True)
        pen = TTGlyphPen(None)
        path.draw(Cu2QuPen(pen, max_err=em * 0.0006, reverse_direction=True, all_quadratic=True))
        new[name] = pen.glyph()
    table = font['glyf']
    for name, glyph in new.items():
        table[name] = glyph
        glyph.recalcBounds(table)
        font['hmtx'].metrics[name] = (widths[name], glyph.xMin if glyph.numberOfContours else 0)
    # Instructions belong to the old outlines; kerning has no place in a typewriter face.
    for tag in ('fpgm', 'prep', 'cvt ', 'hdmx', 'VDMX', 'LTSH', 'kern', 'DSIG'):
        if tag in font:
            del font[tag]
    gasp = font['gasp'] = newTable('gasp')
    gasp.version, gasp.gaspRange = 1, {0xFFFF: 0x000F}  # smooth at every size (Windows)
    sub = {('400', 'normal'): 'Regular', ('400', 'italic'): 'Italic', ('700', 'normal'): 'Bold', ('700', 'italic'): 'Bold Italic'}[weight, style]
    full = f'{FAMILY} {sub}'
    texts = {1: FAMILY, 2: sub, 3: f'{full}; 2027', 4: full, 6: full.replace(' ', '').replace('KinoturaTinta', 'KinoturaTinta-'), 16: FAMILY, 17: sub}
    for rec in font['name'].names:
        if rec.nameID in texts:
            rec.string = texts[rec.nameID]
    for lang in ((3, 1, 0x409),):
        old = font['name'].getDebugName(0) or ''
        if 'Kinotura' not in old:
            font['name'].setName(f'{old} Kinotura Tinta: modified version, Copyright 2027 Kinotura.', 0, *lang)
    for flavor in ('woff2', 'woff'):
        # The app shows WOFF2; the PDF library needs WOFF, and of the extended part only the regular face.
        if flavor == 'woff' and part == 'latin-ext' and (weight, style) != ('400', 'normal'):
            continue
        font.flavor = flavor
        path = os.path.join(OUT, f'tinta-{part}-{weight}-{style}.{flavor}')
        font.save(path)
        again = TTFont(path)
        assert {n: w for n, (w, _) in again['hmtx'].metrics.items()} == widths, path
        assert again.getBestCmap() == TTFont(os.path.join(SRC, stem + '.woff')).getBestCmap(), path
    print(stem, len(widths), 'glyphs', os.path.getsize(os.path.join(OUT, f'tinta-{part}-{weight}-{style}.woff2')) // 1024, 'KB')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for part in ('latin', 'latin-ext'):
        for weight in ('400', '700'):
            for style in ('normal', 'italic'):
                make(part, weight, style)
