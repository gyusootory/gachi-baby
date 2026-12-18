"""가치육아 앱 아이콘·파비콘 생성기 (v10 · 베이비트렌드 톤) — 이 스크립트가 곧 사양서다.

사용: python3 scripts/brand/make_icons.py
입력: scripts/brand/source/boy_12m_cutout.webp (cutout.py로 만든 캐릭터 오림)
출력(public/, 모두 RGB · 알파 없음 · sRGB PNG):
  icon-192-v7.png · icon-512-v7.png · icon-maskable-512-v7.png
  apple-touch-icon-v7.png(180) · favicon-32-v7.png · favicon-64-v7.png

디자인(마스터 프롬프트 6-3):
  - 배경: 135° 선형 그라데이션 #FDFAF4 → #F1E8DA (파란 계열 없음)
  - 캐릭터: 캔버스 높이의 80%, 바깥 6%는 배경만
  - 캐릭터 뒤: #1E5349 얇은 원형 링(512 기준 6px, 알파 12%)
  - 악센트: 테라코타 #C4603F 점 1개, 우하단, 지름 = 캔버스의 5%(512 기준 26px)
  - maskable: 단색 #FAF7F1 배경, 캐릭터는 가운데 안전 원(반지름 40%) 안
  - favicon: 같은 배경 + 얼굴 확대 크롭(32px에서 눈·볼이 보이게)
  - apple-touch: 모서리 라운드 없이 꽉 찬 사각(iOS가 깎음)
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'scripts/brand/source/boy_12m_cutout.webp'
PUB = ROOT / 'public'

BG_FROM = (0xFD, 0xFA, 0xF4)
BG_TO = (0xF1, 0xE8, 0xDA)
BG_FLAT = (0xFA, 0xF7, 0xF1)
PINE = (0x1E, 0x53, 0x49)
TERRA = (0xC4, 0x60, 0x3F)
WORK = 1024  # 크게 그린 뒤 줄여서 가장자리를 매끈하게


def gradient(size: int) -> Image.Image:
    """135°(왼쪽 위 → 오른쪽 아래) 선형 그라데이션"""
    im = Image.new('RGB', (size, size))
    px = im.load()
    span = 2 * (size - 1)
    for y in range(size):
        for x in range(size):
            t = (x + y) / span
            px[x, y] = tuple(round(a + (b - a) * t) for a, b in zip(BG_FROM, BG_TO))
    return im


def character(height: int) -> Image.Image:
    ch = Image.open(SRC).convert('RGBA')
    w = round(ch.width * height / ch.height)
    ch = ch.resize((w, height), Image.LANCZOS)
    return ch


def ring(canvas: Image.Image, cx: float, cy: float, r: float, width: float, alpha: float):
    layer = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=PINE + (round(255 * alpha),), width=round(width))
    canvas.alpha_composite(layer)


def soft_shadow(canvas: Image.Image, cx: float, y: float, w: float, h: float):
    layer = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).ellipse((cx - w / 2, y - h / 2, cx + w / 2, y + h / 2), fill=PINE + (26,))
    canvas.alpha_composite(layer.filter(ImageFilter.GaussianBlur(h / 2.5)))


def full_icon() -> Image.Image:
    """일반 아이콘(512·192·180의 공통 원화)"""
    S = WORK
    cv = gradient(S).convert('RGBA')
    ring(cv, S / 2, S / 2, S * 0.40, S * 6 / 512, 0.12)
    h = round(S * 0.80)
    ch = character(h)
    top = round(S * 0.10)
    soft_shadow(cv, S / 2, top + h - S * 0.01, ch.width * 0.62, S * 0.035)
    cv.alpha_composite(ch, (round((S - ch.width) / 2), top))
    dot = S * 26 / 512
    cx, cy = S * 0.94 - S * 0.06 - dot / 2, S * 0.94 - S * 0.06 - dot / 2  # 6% 여백 안쪽 우하단
    ImageDraw.Draw(cv).ellipse((cx - dot / 2, cy - dot / 2, cx + dot / 2, cy + dot / 2), fill=TERRA + (255,))
    return cv.convert('RGB')


def maskable_icon() -> Image.Image:
    S = WORK
    cv = Image.new('RGBA', (S, S), BG_FLAT + (255,))
    ring(cv, S / 2, S / 2, S * 0.36, S * 6 / 512, 0.12)
    h = round(S * 0.64)  # 키 큰 캐릭터의 모서리까지 안전 원(반지름 40%) 안에 들어오는 크기
    ch = character(h)
    cv.alpha_composite(ch, (round((S - ch.width) / 2), round((S - h) / 2)))
    return cv.convert('RGB')


def favicon() -> Image.Image:
    """얼굴 확대: 캐릭터를 캔버스 높이의 150%로 키워 머리만 보이게"""
    S = WORK
    cv = gradient(S).convert('RGBA')
    h = round(S * 1.50)
    ch = character(h)
    # 원본 오림 기준 얼굴 중심은 가로 54%, 세로 26% 근처(손을 든 쪽 때문에 가로 중심이 약간 오른쪽)
    fx, fy = ch.width * 0.545, h * 0.265
    cv.alpha_composite(ch, (round(S / 2 - fx), round(S * 0.53 - fy)))
    return cv.convert('RGB')


def save(im: Image.Image, size: int, name: str, sharpen: bool = False):
    out = im.resize((size, size), Image.LANCZOS)
    if sharpen:
        out = out.filter(ImageFilter.UnsharpMask(radius=1, percent=60, threshold=2))
    out.save(PUB / name, optimize=True)
    print(f'{name:28s} {size}x{size} {out.mode} {(PUB / name).stat().st_size:>7,} B')


def main():
    full = full_icon()
    save(full, 512, 'icon-512-v7.png')
    save(full, 192, 'icon-192-v7.png')
    save(full, 180, 'apple-touch-icon-v7.png')
    save(maskable_icon(), 512, 'icon-maskable-512-v7.png')
    fav = favicon()
    save(fav, 64, 'favicon-64-v7.png', sharpen=True)
    save(fav, 32, 'favicon-32-v7.png', sharpen=True)


if __name__ == '__main__':
    main()
