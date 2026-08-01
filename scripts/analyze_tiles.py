#!/usr/bin/env python3
"""Analisis tile Kenney — deteksi pohon (hijau+batang), pagar (abu garis), air (teal)."""
import subprocess, re, os, sys

def stats(path):
    out = subprocess.run(['magick', path, '-alpha', 'off', 'txt:-'],
                         capture_output=True, text=True).stdout
    px = re.findall(r'#[0-9A-F]{6}', out)
    if not px:
        return None
    total = len(px)
    greens = browns = teals = grays = 0
    for hx in px:
        r = int(hx[1:3], 16); g = int(hx[3:5], 16); b = int(hx[5:7], 16)
        mx, mn = max(r, g, b), min(r, g, b)
        if mx == mn:
            grays += 1
            continue
        d = mx - mn
        if mx == r:
            h = (60 * ((g - b) / d)) % 360
        elif mx == g:
            h = 60 * ((b - r) / d) + 120
        else:
            h = 60 * ((r - g) / d) + 240
        if 70 <= h <= 160 and g > 90:
            greens += 1
        elif 10 <= h <= 55 and r > 70 and r > b:
            browns += 1
        elif 165 <= h <= 215 and b > 110:
            teals += 1
    return total, greens, browns, teals, grays

def scan(folder, label, min_green=0.15, min_brown=0.02):
    print(f'=== {label} ===')
    rows = []
    for f in sorted(os.listdir(folder)):
        if not f.endswith('.png'):
            continue
        s = stats(os.path.join(folder, f))
        if not s:
            continue
        total, greens, browns, teals, grays = s
        gp, bp, tp = greens / total, browns / total, teals / total
        # pohon: banyak hijau + ada batang coklat, bukan air
        if gp >= min_green and bp >= min_brown and tp < gp:
            rows.append((f, gp, bp, tp))
    rows.sort(key=lambda r: -r[1])
    for f, gp, bp, tp in rows[:40]:
        print(f'  {f}  green={gp:.0%} brown={bp:.0%} teal={tp:.0%}')

if __name__ == '__main__':
    scan(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'tiles')
