"""Cắt bảng trong 1 trang scan thành ô (hàng × cột) dựa vào đường kẻ đen."""
import glob
import numpy as np
import pymupdf

PDF = [x for x in glob.glob(r'D:/Ti*/*.pdf') if '5000' in x][0]


def page_image(doc, page_no: int) -> np.ndarray:
    """Ảnh xám (0 = đen) của trang, độ phân giải gốc 300dpi."""
    pix = doc[page_no - 1].get_pixmap(dpi=300, colorspace=pymupdf.csGRAY)
    return np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width)


def _runs(mask: np.ndarray) -> list[int]:
    """Gom các vị trí liền nhau thành 1 đường (lấy tâm)."""
    idx = np.flatnonzero(mask)
    if not len(idx):
        return []
    groups, start, prev = [], idx[0], idx[0]
    for i in idx[1:]:
        if i > prev + 3:
            groups.append((start + prev) // 2)
            start = i
        prev = i
    groups.append((start + prev) // 2)
    return groups


def find_grid(img: np.ndarray):
    dark = img < 110
    h, w = dark.shape
    rows = _runs(dark.mean(axis=1) > 0.45)           # đường kẻ ngang chạy gần hết bề ngang bảng
    if len(rows) < 2:
        return [], []
    top, bottom = rows[0], rows[-1]
    cols = _runs(dark[top:bottom].mean(axis=0) > 0.6)  # đường kẻ dọc chạy hết chiều cao bảng
    return rows, cols


def clean(cell: np.ndarray, margin=12) -> np.ndarray:
    """Xoá vệt đường kẻ sót ở mép, cắt gọn quanh chữ, chừa lề trắng (OCR đọc dòng có lề tốt hơn)."""
    c = cell.copy()
    dark = c < 140
    c[dark.mean(axis=1) > 0.5, :] = 255           # vệt kẻ ngang
    c[:, dark.mean(axis=0) > 0.5] = 255           # vệt kẻ dọc
    ink = np.argwhere(c < 140)
    if not len(ink):
        return np.full((32, 64), 255, np.uint8)
    (y0, x0), (y1, x1) = ink.min(0), ink.max(0)
    c = c[y0:y1 + 1, x0:x1 + 1]
    return np.pad(c, margin, constant_values=255)


def cells(img, rows, cols, pad=4, tidy=False):
    """[[ảnh ô cột 0..n] mỗi hàng]. tidy=True: cắt sát đường kẻ + clean() (cho cột tiếng Việt, giữ đuôi chữ y/g/p)."""
    out = []
    for r in range(len(rows) - 1):
        y0, y1 = rows[r] + pad, rows[r + 1] - pad
        if y1 - y0 < 20:
            continue
        out.append([(clean if tidy else (lambda a: a))(img[y0:y1, cols[c] + pad:cols[c + 1] - pad]) for c in range(len(cols) - 1)])
    return out


if __name__ == '__main__':
    import sys
    from PIL import Image
    doc = pymupdf.open(PDF)
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 2
    img = page_image(doc, n)
    rows, cols = find_grid(img)
    print('rows', len(rows), rows[:4], '... cols', cols)
    cs = cells(img, rows, cols)
    print('cell rows', len(cs))
    for c, part in enumerate(cs[3]):
        Image.fromarray(part).save(f'_cell{c}.png')
