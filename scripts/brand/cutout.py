"""boy_12m 원본(흰 배경 RGB)에서 캐릭터만 오려 낸다 → scripts/brand/source/boy_12m_cutout.webp (RGBA, 무손실)

사용: python3 scripts/brand/cutout.py <원본 PNG 경로>
  - 원본: 구글 드라이브 '가치육아_시기별_캐릭터_83종/boy_12m.png' (2048×2048)
  - 원본이 없으면 public/characters/boy_12m.webp(360px)를 쓴다(품질은 낮음)
배경 판정: 가장자리와 이어진 '채도 낮고 밝은' 픽셀(흰 배경·회색 그림자) = 배경.
"""
import sys
from collections import deque
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'scripts/brand/source/boy_12m_cutout.webp'
SIZE = 1024  # 저장 크기(아이콘 512·OG 240px에 충분)


def is_bg(p):
    r, g, b = p[:3]
    return min(r, g, b) >= 205 and max(r, g, b) - min(r, g, b) <= 16


def main():
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'public/characters/boy_12m.webp'
    im = Image.open(src).convert('RGB')
    if im.width > SIZE:
        im = im.resize((SIZE, SIZE), Image.LANCZOS)
    w, h = im.size
    px = im.load()
    mask = Image.new('L', (w, h), 255)
    mp = mask.load()
    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.extend([(x, 0), (x, h - 1)])
    for y in range(h):
        q.extend([(0, y), (w - 1, y)])
    while q:  # 가장자리에서 이어진 배경만 지운다(옷의 흰 별 같은 안쪽 밝은 곳은 살림)
        x, y = q.pop()
        i = y * w + x
        if seen[i]:
            continue
        seen[i] = 1
        if not is_bg(px[x, y]):
            continue
        mp[x, y] = 0
        if x > 0: q.append((x - 1, y))
        if x < w - 1: q.append((x + 1, y))
        if y > 0: q.append((x, y - 1))
        if y < h - 1: q.append((x, y + 1))
    # 테두리 흰 띠 제거(1px 깎기) 후 살짝 부드럽게
    mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    out = im.convert('RGBA')
    out.putalpha(mask)
    out = out.crop(mask.getbbox())
    OUT.parent.mkdir(parents=True, exist_ok=True)
    out.save(OUT, lossless=True, quality=100, method=6)
    print('saved', OUT.relative_to(ROOT), out.size)


if __name__ == '__main__':
    main()
