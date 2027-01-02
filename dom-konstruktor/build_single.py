#!/usr/bin/env python3
"""Собирает конструктор в один HTML-файл: все скрипты внутри, three.js и шрифты — с CDN.
Файл открывается двойным щелчком, без сервера (черновики проектов и заявок хранятся локально в браузере).

    python3 build_single.py [выходной.html]
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent


def build() -> str:
    html = (ROOT / 'index.html').read_text(encoding='utf-8')

    def inline(m):
        src = (ROOT / m.group(1)).read_text(encoding='utf-8').replace('</script', '<\\/script')
        return '<script>\n' + src + '\n</script>'

    html = re.sub(r'<script src="([^"]+)"></script>', inline, html)
    # в одном файле источник изображений — встроенный JPG; webp <source> убираем
    html = re.sub(r'<source[^>]*type="image/webp"[^>]*>', '', html)
    # файл без сервера: шрифты — с Google Fonts, three.js и jsPDF — с CDN (запасные адреса в коде)
    # токены бренда — внутрь файла, шрифты Manrope и Inter — с Google Fonts; логотип и иконки сайта — data:-адресами
    import base64
    ld = re.sub(r'@font-face\s*\{[^}]*\}', '', (ROOT / 'brand' / 'ld.css').read_text(encoding='utf-8'))
    gf = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700&family=Manrope:wght@400;500;600;700;800&family=Inter:wght@300;400;500;600&display=swap">' + chr(10) + '<style>' + ld + '</style>'
    html = re.sub(r'<link rel="stylesheet" href="brand/ld\.css(?:\?v=\d+)?">', lambda m: gf, html)
    for f, t in [('brand/logo-horizontal.svg', 'image/svg+xml'), ('brand/mark.svg', 'image/svg+xml'), ('brand/favicon-32.png', 'image/png'), ('brand/apple-touch-icon.png', 'image/png'), ('brand/img/hero-house.jpg', 'image/jpeg'), ('brand/img/hero-house-1000.jpg', 'image/jpeg')]:
        data = '"data:' + t + ';base64,' + base64.b64encode((ROOT / f).read_bytes()).decode() + '"'
        html = re.sub(r'"' + re.escape(f) + r'(?:\?v=\d+)?"', lambda m: data, html)
    # образцы листов в окне покупки — внутрь файла, чтобы работали без сервера
    ep = {}
    for n in ['1', '2', '3', '4', '5', '6', 'cad']:
        raw = (ROOT / "brand" / "img" / "ep" / (n + ".jpg")).read_bytes()
        ep[n] = 'data:image/jpeg;base64,' + base64.b64encode(raw).decode()
    import json as _json
    html = html.replace('</head>', '<script>window.__EP_IMG=' + _json.dumps(ep, separators=(',', ':')) + ';</script></head>', 1)
    return html


if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / 'dist' / 'konstruktor-doma.html')
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(build(), encoding='utf-8')
    print(out, out.stat().st_size, 'байт')
