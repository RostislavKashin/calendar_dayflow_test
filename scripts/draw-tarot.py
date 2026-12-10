"""Render DayFlow's original line illustrations for the 22 major arcana."""
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "frontend/public/cards"
PALETTES = [
    ("#232448", "#e7d4a0"), ("#352747", "#efc9aa"), ("#243d44", "#b9e2d5"),
    ("#3e2a35", "#f0cfab"), ("#382d29", "#f1d094"), ("#24354c", "#d5d9fa"),
]
# Symbols are authored in a 100 × 100 drawing area, centred on the card.
SYMBOLS = [
    '<path d="M7 85 34 62l19 11 15-9 24 21M25 67l7-21 17-11m-17 11 19 10 10-12M32 46l-4 14 9 8m12-16 13 10"/><circle cx="40" cy="27" r="7"/><path d="m49 35 25-16 9 8-7 12zM72 18l3-6"/><path d="m12 77 7-7 5 5"/>',
    '<path d="M18 72h64v9H18zm6 9v9m53-9v9M35 65l15-14 15 14M50 51V24m-2 2L64 9m-28 9c-10-11-18 7-5 7 11 0 15-12 21-12 8 0 8 14 0 14-7 0-11-6-16-9Z"/><circle cx="73" cy="62" r="4"/><path d="m25 65 4-9 4 9z"/>',
    '<path d="M18 26h12v53H18zm52 0h12v53H70zM13 25h23m28 0h23M13 80h23m28 0h23M42 64l-7 13h30l-7-13zm0-27a16 16 0 1 0 18 20 17 17 0 0 1-18-20Z"/><path d="M41 84h18m-9-67v12m-6-6h12"/>',
    '<path d="M50 83V30m0 43c-4-27-33-20-32-37 16-1 24 11 32 30m0 8c5-25 34-21 34-39-15 0-25 10-34 28"/><circle cx="50" cy="23" r="11"/><path d="M38 85h24m-27 4h30M48 13l-2 8 7 3-3 9"/><circle cx="19" cy="24" r="4"/><circle cx="81" cy="22" r="5"/>',
    '<path d="m21 44 5-23 13 13 11-19 11 19 13-13 5 23zm0 0h58v11H21zM34 55v32m32-32v32M25 88h50M50 62v18m-7-11h14"/><circle cx="50" cy="42" r="3"/>',
    '<path d="M27 86V54l23-18 23 18v32M22 86h56M50 37V14m-12 8h24m-20 8h16M34 61h10v13H34zm22 0h10v13H56z"/><path d="m32 82 8-10 8 10m4 0 8-10 8 10"/>',
    '<path d="M50 73 23 46c-15-16 9-30 20-15l7 8 7-8c11-15 35-1 20 15zM12 75l14-10 13 9 11 12 11-12 13-9 14 10"/><path d="M50 10v12m-6-6h12m-39 1 7 7m59-7-7 7"/>',
    '<path d="M22 52h57l-7 23H32zm8 0 10-14h26l11 14m-28-14 3-18 12 7-12 4M20 86h62"/><circle cx="35" cy="78" r="9"/><circle cx="71" cy="78" r="9"/><path d="m16 27 9-5 9 5-9 5z"/>',
    '<path d="M16 66c4-26 13-35 33-37l7-10 9 8 10-4 7 13 7 7-8 9-14-2-2 16-8 13h-9l7-18m-24 0-6 18h-9V66m24-33c-12 0-21-6-19-17m46 24h3"/><path d="M37 18c-9-7-13 7-4 7 7 0 11-10 16-10 7 0 8 11 1 11-5 0-10-6-13-8Z"/>',
    '<path d="m15 85 20-34 12 15 13-28 26 47zM54 38l4-16h15l4 16zM61 22v-6a4 4 0 0 1 8 0v6m-4 6v7m-17-8h-7m43 0h7M57 45l8 6 8-6"/><circle cx="24" cy="31" r="7"/>',
    '<circle cx="50" cy="50" r="33"/><circle cx="50" cy="50" r="22"/><circle cx="50" cy="50" r="6"/><path d="M50 11v17m0 44v17M11 50h17m44 0h17M23 23l12 12m30 30 12 12M23 77l12-12m30-30 12-12"/>',
    '<path d="M50 18v68M31 86h38M18 34l32-9 32 9m-64 0L8 57h21zm64 0L71 57h21zM9 62c4 10 16 10 20 0m42 0c4 10 16 10 20 0M50 12l5 8-5 7-5-7z"/>',
    '<path d="M16 17h68M57 17v21l-14 13 15 9v11m-15-20-8-13 5-9m18 37-14 8 12 11 15-7-13-12"/><circle cx="59" cy="74" r="15"/><path d="M15 22v64m70-64v64"/>',
    '<path d="M14 82h72M28 80c-3-15 6-26 22-26s25 11 22 26M50 54V23m0 18c-13 2-23-8-22-20 14 0 20 8 22 20m0 9c12-2 20-11 20-23-11 0-18 8-20 23m-6 18 12 0"/><path d="M15 51h12m-6-6v12m58-10h12m-6-6v12"/>',
    '<path d="M15 29h26L28 48zm13 19v13m-10 0h20m21-8h26L72 72zm13 19v13m-10 0h20M30 33c14-8 22-6 26 3l6 21M43 69c5 7 11 8 17 5"/><path d="M18 75h10m-5-5v10m52-60h10m-5-5v10"/>',
    '<path d="m34 34-15-7 4 13 13 7m30-13 15-7-4 13-13 7M35 39l15-12 15 12-4 23-11 12-11-12zM26 76c-12-18 4-25 10-14m28 0c6-11 22-4 10 14M41 49h4m10 0h4m-13 9h8"/><path d="m28 21 4-9 6 7m24 0 6-7 4 9"/>',
    '<path d="M31 86V39h38v47zm0-47-5-10h48l-5 10M39 85V69h10v16m10-40v9h-8v-9zM66 14 52 33h12l-8 18 24-24H66l8-13zM18 51l7 5m53 7 7-5m-61 20-7 9m57-10 8 8"/>',
    '<path d="m50 14 5 14 15 1-12 9 4 15-12-9-12 9 4-15-12-9 15-1zM14 75c12-11 24-11 36 0s24 11 36 0M14 86c12-11 24-11 36 0s24 11 36 0M16 39h10m-5-5v10m53-3h10m-5-5v10"/>',
    '<path d="M47 13a21 21 0 1 0 24 30 22 22 0 0 1-24-30ZM13 77V50l10-8 10 8v27m34 0V50l10-8 10 8v27M14 86c19-20 33-9 37-5 7 7 19 10 35 5"/><circle cx="50" cy="59" r="3"/>',
    '<circle cx="50" cy="40" r="20"/><path d="M50 9v7m0 48v7M19 40h7m48 0h7M28 18l5 5m34 34 5 5m-44 0 5-5m34-34 5-5M17 86c15-12 27-12 35 0 11-12 22-12 32-1M42 42c4 7 12 7 16 0"/>',
    '<path d="m24 33 47-16v33L24 40zm0 0v7l-8 4v-15zm46-16 8-6v44l-8-5M31 42l8 15 9-3-6-9M54 63l-15 23m15-23 17 23m-30-8 13-15 14 15M54 60v-7"/><path d="m84 22 7-4m-7 15h9m-9 11 7 4"/>',
    '<ellipse cx="50" cy="50" rx="33" ry="40"/><path d="M22 29c24 6 20 40 56 41M22 71c36-1 32-35 56-42M50 33l13 17-13 17-13-17z"/><circle cx="50" cy="50" r="4"/><circle cx="50" cy="18" r="3"/><circle cx="50" cy="82" r="3"/>',
]

BASE = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 200" role="img">
<rect x="1" y="1" width="138" height="198" rx="15" fill="{background}"/>
<g fill="none" stroke="{ink}" stroke-width="1">
<rect x="6" y="6" width="128" height="188" rx="11" opacity=".8"/>
<rect x="11" y="11" width="118" height="178" rx="8" opacity=".32"/>
<path d="M19 39h102M19 162h102m-5-141h5v5M24 21h-5v5m97 153h5v-5m-97 5h-5v-5"/>
<circle cx="70" cy="100" r="49" opacity=".21" stroke-dasharray="1 3"/>
<path d="m20 96 4 4-4 4-4-4zm100 0 4 4-4 4-4-4z"/>
</g>
<g transform="translate(20 49)" fill="none" stroke="{ink}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">{symbol}</g>
<g fill="{ink}" text-anchor="middle" font-family="Georgia, serif">
<text x="70" y="28" font-size="12">{label}</text><text x="70" y="180" font-size="10">✦</text>
</g></svg>
'''
ROMAN = "0 I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX XXI".split()


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for index, symbol in enumerate(SYMBOLS):
        background, ink = PALETTES[index % len(PALETTES)]
        (OUT / f"{index}.svg").write_text(BASE.format(
            background=background, ink=ink, label=ROMAN[index], symbol=symbol
        ), encoding="utf-8")
    (OUT / "back.svg").write_text(BASE.format(
        background="#2b2040", ink="#e8cda3", label="DAYFLOW",
        symbol='<path d="M50 9 87 50 50 91 13 50zM50 20 77 50 50 80 23 50z"/><circle cx="50" cy="50" r="17"/><path d="M50 36c1 9 5 13 14 14-9 1-13 5-14 14-1-9-5-13-14-14 9-1 13-5 14-14Z"/><path d="M12 18v12m-6-6h12m70-6v12m-6-6h12M12 70v12m-6-6h12m70-6v12m-6-6h12"/>',
    ), encoding="utf-8")


if __name__ == "__main__":
    main()
