#!/usr/bin/env python3
"""
Asset organization and normalization script for:
A Escola Depois da Meia-Noite (IMP-01)

Preserves all original attachments in public/assets/aistudio/,
copies official assets into structured directories, and produces
normalized spritesheets and cropped collectible/object sprites
using ImageMagick (nearest-neighbor pixel-art preservation).
"""

import os
import shutil
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SRC_DIR = os.path.join(ROOT, 'public', 'assets', 'aistudio')
ASSETS_DIR = os.path.join(ROOT, 'public', 'assets')

COPY_MAP = {
    'main-menu-background_28493744.png': 'backgrounds/main-menu-background.png',
    'character-selection-background_d0866fd1.png': 'backgrounds/character-selection-background.png',
    'game-over-background_946d864b.png': 'backgrounds/game-over-background.png',
    'victory-background_146f2a3b.png': 'backgrounds/victory-background.png',
    'game-logo_e57c9224.png': 'ui/game-logo.png',
    'school-logo_f0a66b8a.png': 'ui/school-logo.png',
    # Note: lucas-portrait_e69dfd90.png is actually the Lucas reference sheet (1672x941).
    'lucas-portrait_e69dfd90.png': 'characters/lucas/lucas-reference.png',
    # Note: lucas-portrait.png_d39e716f.png is the actual vertical portrait (1024x1536).
    'lucas-portrait.png_d39e716f.png': 'characters/lucas/lucas-portrait.png',
    'lucas-spritesheet_10158b44.png': 'characters/lucas/lucas-spritesheet.png',
    'laura-reference_65b769f1.png': 'characters/laura/laura-reference.png',
    'laura-portrait_d42d7389.png': 'characters/laura/laura-portrait.png',
    'laura-spritesheet_20523f19.png': 'characters/laura/laura-spritesheet.png',
    'vigia-reference_a136a358.png': 'characters/vigia/vigia-reference.png',
    'vigia-spritesheet_4c1bf99a.png': 'characters/vigia/vigia-spritesheet.png',
    'school-map-01.png_10b6f957.png': 'maps/school-map-01.png',
    'collectibles-spritesheet_cc1c97cf.png': 'items/collectibles-spritesheet.png',
    'interactive-objects_8c6e741b.png': 'items/interactive-objects.png',
}


def run(cmd: list[str]) -> bytes:
    return subprocess.check_output(cmd)


def read_rgba(path: str) -> tuple[int, int, bytes]:
    dims = run(['identify', '-format', '%w %h', path]).decode().strip().split()
    w, h = int(dims[0]), int(dims[1])
    raw = run(['convert', path, '-depth', '8', 'rgba:-'])
    return w, h, raw


def intervals(flags: list[bool], min_gap: int = 4) -> list[tuple[int, int]]:
    segs: list[tuple[int, int]] = []
    in_seg = False
    start = 0
    for i, v in enumerate(flags):
        if v and not in_seg:
            in_seg = True
            start = i
        elif not v and in_seg:
            in_seg = False
            segs.append((start, i - 1))
    if in_seg:
        segs.append((start, len(flags) - 1))

    # Merge tiny internal gaps (e.g. disconnected head/shadow pixel) smaller than min_gap
    merged: list[tuple[int, int]] = []
    for seg in segs:
        if merged and seg[0] - merged[-1][1] <= min_gap:
            merged[-1] = (merged[-1][0], seg[1])
        else:
            merged.append(seg)
    return merged


def copy_originals() -> None:
    print('1. Copying official assets to structured directories...')
    for src_name, rel_dst in COPY_MAP.items():
        src_path = os.path.join(SRC_DIR, src_name)
        dst_path = os.path.join(ASSETS_DIR, rel_dst)
        if not os.path.exists(src_path):
            raise FileNotFoundError(f'Missing source asset: {src_path}')
        os.makedirs(os.path.dirname(dst_path), exist_ok=True)
        shutil.copy2(src_path, dst_path)
        print(f'   copied -> public/assets/{rel_dst}')


def normalize_spritesheet(
    src_rel: str,
    dst_rel: str,
    frame_w: int,
    frame_h: int,
    target_sprite_h: int,
    row_plan: list[tuple[int, bool]],
) -> None:
    """
    row_plan: list of 4 tuples (source_row_index, flip_horizontal)
    corresponding to output rows: 0=Down, 1=Up, 2=Left, 3=Right.
    """
    src_path = os.path.join(ASSETS_DIR, src_rel)
    dst_path = os.path.join(ASSETS_DIR, dst_rel)
    w, h, raw = read_rgba(src_path)

    # Detect 4 row bands using alpha > 16
    row_has = [False] * h
    for y in range(h):
        ro = y * w * 4
        for x in range(w):
            if raw[ro + x * 4 + 3] > 16:
                row_has[y] = True
                break
    y_segs = [s for s in intervals(row_has, min_gap=8) if s[1] - s[0] > 40]
    if len(y_segs) != 4:
        raise RuntimeError(f'{src_rel}: expected 4 Y bands, got {y_segs}')

    # Detect 4 column bands globally across sheet (consistent per column)
    col_has = [False] * w
    for y in range(h):
        ro = y * w * 4
        for x in range(w):
            if raw[ro + x * 4 + 3] > 16:
                col_has[x] = True
    x_segs = [s for s in intervals(col_has, min_gap=8) if s[1] - s[0] > 40]
    if len(x_segs) != 4:
        raise RuntimeError(f'{src_rel}: expected 4 X bands, got {x_segs}')

    # Find exact max source height across all 16 frames for proportional baseline scaling
    cells: list[list[tuple[int, int, int, int]]] = []
    max_src_h = 0
    for r in range(4):
        y0, y1 = y_segs[r]
        row_cells = []
        for c in range(4):
            x0, x1 = x_segs[c]
            minx, miny, maxx, maxy = x1, y1, x0, y0
            for y in range(y0, y1 + 1):
                ro = y * w * 4
                for x in range(x0, x1 + 1):
                    if raw[ro + x * 4 + 3] > 16:
                        if x < minx:
                            minx = x
                        if x > maxx:
                            maxx = x
                        if y < miny:
                            miny = y
                        if y > maxy:
                            maxy = y
            cw = maxx - minx + 1
            ch = maxy - miny + 1
            if ch > max_src_h:
                max_src_h = ch
            row_cells.append((minx, miny, cw, ch))
        cells.append(row_cells)

    scale = target_sprite_h / max_src_h
    tmp_dir = os.path.join(ROOT, '.tmp_norm')
    os.makedirs(tmp_dir, exist_ok=True)

    bottom_pad = 2
    frame_files: list[str] = []

    for out_r, (src_r, flip_h) in enumerate(row_plan):
        for c in range(4):
            bx, by, bw, bh = cells[src_r][c]
            new_w = max(1, round(bw * scale))
            new_h = max(1, round(bh * scale))
            # Clamp to frame bounds if slightly wider
            if new_w > frame_w - 2:
                ratio = (frame_w - 2) / new_w
                new_w = frame_w - 2
                new_h = max(1, round(new_h * ratio))

            paste_x = (frame_w - new_w) // 2
            paste_y = frame_h - bottom_pad - new_h
            out_frame = os.path.join(tmp_dir, f'frame_{out_r}_{c}.png')

            cmd = [
                'convert',
                src_path,
                '-crop', f'{bw}x{bh}+{bx}+{by}',
                '+repage',
                # Remove faint background alpha noise <= 10/255
                '-channel', 'A', '-fx', 'a<0.04?0:a', '+channel',
            ]
            if flip_h:
                cmd.append('-flop')
            cmd += [
                '-filter', 'Point',
                '-resize', f'{new_w}x{new_h}!',
                '-background', 'none',
                '-extent', f'{frame_w}x{frame_h}-{paste_x}-{paste_y}',
                out_frame,
            ]
            subprocess.check_call(cmd)
            frame_files.append(out_frame)

    # Assemble 4x4 grid with montage
    sheet_w = frame_w * 4
    sheet_h = frame_h * 4
    subprocess.check_call([
        'montage',
        *frame_files,
        '-tile', '4x4',
        '-geometry', f'{frame_w}x{frame_h}+0+0',
        '-background', 'none',
        f'PNG32:{dst_path}',
    ])
    shutil.rmtree(tmp_dir, ignore_errors=True)
    print(f'   normalized -> public/assets/{dst_rel} ({sheet_w}x{sheet_h}, frame {frame_w}x{frame_h})')


def cut_collectibles() -> None:
    src_path = os.path.join(ASSETS_DIR, 'items/collectibles-spritesheet.png')
    crops = [
        ('items/flashlight.png', 54, 76, 429, 398),
        ('items/battery.png', 572, 77, 391, 397),
        ('items/office-key.png', 1073, 78, 374, 389),
        ('items/gate-key.png', 62, 547, 396, 421),
        ('items/fuse.png', 556, 562, 395, 399),
        ('items/note.png', 1033, 540, 445, 421),
    ]
    print('3. Slicing collectibles into individual 64x64 transparent PNGs...')
    for dst_rel, x, y, w, h in crops:
        dst_path = os.path.join(ASSETS_DIR, dst_rel)
        subprocess.check_call([
            'convert',
            src_path,
            '-crop', f'{w}x{h}+{x}+{y}',
            '+repage',
            '-filter', 'Point',
            '-resize', '56x56',
            '-background', 'none',
            '-gravity', 'center',
            '-extent', '64x64',
            f'PNG32:{dst_path}',
        ])
        print(f'   sliced -> public/assets/{dst_rel} (64x64)')


def cut_interactive_objects() -> None:
    src_path = os.path.join(ASSETS_DIR, 'items/interactive-objects.png')
    out_dir = os.path.join(ASSETS_DIR, 'items/objects')
    os.makedirs(out_dir, exist_ok=True)
    crops = [
        ('items/objects/locker-closed.png', 83, 88, 176, 407),
        ('items/objects/locker-open.png', 305, 83, 203, 412),
        ('items/objects/door-closed.png', 565, 89, 225, 403),
        ('items/objects/door-open.png', 862, 88, 280, 405),
        ('items/objects/door-locked.png', 1202, 88, 270, 404),
        ('items/objects/electrical-panel-closed.png', 47, 625, 174, 267),
        ('items/objects/electrical-panel-open.png', 238, 625, 222, 269),
        ('items/objects/computer-desk.png', 476, 637, 289, 300),
        ('items/objects/bookshelf.png', 778, 552, 245, 377),
        ('items/objects/gate-closed.png', 1078, 537, 420, 182),
        ('items/objects/gate-open.png', 1068, 739, 429, 193),
    ]
    print('4. Slicing interactive objects preserving original aspect ratios...')
    for dst_rel, x, y, w, h in crops:
        dst_path = os.path.join(ASSETS_DIR, dst_rel)
        # Keep crisp pixel art at 50% scale (still high-res for UI modals/icons, ~90-215px)
        nw = max(1, round(w * 0.5))
        nh = max(1, round(h * 0.5))
        subprocess.check_call([
            'convert',
            src_path,
            '-crop', f'{w}x{h}+{x}+{y}',
            '+repage',
            '-filter', 'Point',
            '-resize', f'{nw}x{nh}!',
            f'PNG32:{dst_path}',
        ])
        print(f'   sliced -> public/assets/{dst_rel} ({nw}x{nh})')


def main() -> int:
    copy_originals()
    print('2. Normalizing character spritesheets...')
    # Lucas: src row 0=Down, 1=Up, 2=Right, 3=Right (duplicate) -> Row 2 gets flipped Right
    normalize_spritesheet(
        'characters/lucas/lucas-spritesheet.png',
        'characters/lucas/lucas-spritesheet-normalized.png',
        frame_w=64,
        frame_h=64,
        target_sprite_h=58,
        row_plan=[(0, False), (1, False), (2, True), (2, False)],
    )
    # Laura: src row 0=Down, 1=Up, 2=Right, 3=Left -> swap row 2 & 3
    normalize_spritesheet(
        'characters/laura/laura-spritesheet.png',
        'characters/laura/laura-spritesheet-normalized.png',
        frame_w=64,
        frame_h=64,
        target_sprite_h=58,
        row_plan=[(0, False), (1, False), (3, False), (2, False)],
    )
    # Vigia: taller entity ("Altura: superior aos alunos"), use 80x80 frame (320x320)
    normalize_spritesheet(
        'characters/vigia/vigia-spritesheet.png',
        'characters/vigia/vigia-spritesheet-normalized.png',
        frame_w=80,
        frame_h=80,
        target_sprite_h=74,
        row_plan=[(0, False), (1, False), (2, False), (3, False)],
    )
    cut_collectibles()
    cut_interactive_objects()
    print('Done.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
