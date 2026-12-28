# Luyện 5000 từ vựng HSK

Ứng dụng web luyện từ vựng HSK 1–6 từ tài liệu **"5000 từ vựng HSK-6"** (Tiếng Trung Ánh Dương):

- **Flashcard**: lật thẻ Hán → Việt hoặc Việt → Hán, bấm *Nhớ / Chưa nhớ*. Ôn lại theo hộp Leitner (1 ngày, 3 ngày, 1 tuần, 2 tuần, 1 tháng).
- **Gõ chữ Hán** (kiểu bảng Excel): bảng 20 từ/bài gồm STT · Giải thích · ô gõ chữ Hán · Check **True/False**. Gõ bằng bộ gõ tiếng Trung, Enter để chấm, nút 👁 xem đáp án; chữ đã gõ được lưu lại.
- **Luyện câu**: mỗi từ 2 câu mẫu (chữ Hán · pinyin · dịch). Đọc câu tiếng Việt, gõ câu chữ Hán, Check True/False, chữ gõ thiếu/sai tô đỏ. Câu mẫu cũng hiện ở Flashcard, Gõ chữ và Danh sách từ (từ đang học tô đỏ).
- **Luyện viết chữ Hán**: xem nghĩa và pinyin, tự viết từng nét trên ô chữ điền (米字格). Máy chấm từng nét, sai 3 lần thì gợi ý. Có nút xem hoạt ảnh thứ tự nét.
- **Trắc nghiệm**: chữ Hán → chọn nghĩa tiếng Việt đúng trong 4 đáp án (hoặc ngược lại). Câu sai được đưa vào "Hay sai" và vào lại hàng ôn flashcard.
- **Danh sách từ**: tra theo chữ Hán, pinyin không dấu hoặc nghĩa; nghe phát âm; **sửa nghĩa** nếu máy đọc sai từ bản scan.

Tiến độ lưu trong trình duyệt. Ở *Tổng quan* có nút tải / nạp file tiến độ để chuyển máy.

## Chạy

Cần Node.js 20+.

```sh
npm install
npm run strokes   # chép dữ liệu nét viết cho các chữ trong bộ từ (1 lần)
npm run dev       # mở http://127.0.0.1:5173
```

Bản dùng hằng ngày: `npm run build` rồi mở bằng `npm run preview`, hoặc đưa thư mục `dist/` lên bất kỳ host tĩnh nào (Cloudflare Pages, GitHub Pages…).

## Nguồn dữ liệu

| Phần | Nguồn |
|---|---|
| Nghĩa tiếng Việt, thứ tự từ, trang | PDF "5000 từ vựng HSK-6" — bản scan, đọc bằng OCR (RapidOCR + VietOCR) |
| Chữ Hán, pinyin có dấu, cấp HSK | Danh sách HSK 2.0 chính thức — [complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) (MIT). PDF dùng đúng danh sách này; OCR chỉ để tìm đúng từ |
| Nét viết | [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data) (giấy phép Arphic, kèm trong `public/strokes/ARPHICPL.TXT`) |
| Phát âm | Giọng tiếng Trung có sẵn của máy (Web Speech API) |

**4.993 từ** (HSK1 153 · HSK2 147 · HSK3 298 · HSK4 599 · HSK5 1.298 · HSK6 2.498). Chữ Hán, pinyin, cấp HSK đã đối chiếu với danh sách chính thức. Khoảng 280 dòng khó (OCR lỗi, ghép không chắc, chữ đọc nhầm) đã được **so bằng mắt với ảnh scan** và sửa trong `tools/manual.json`, `tools/vi_fix.json`.

Nghĩa tiếng Việt do máy đọc từ ảnh scan: kiểm tra ngẫu nhiên 40 từ thấy ~3 từ sai nhẹ một chữ (thường là d/đ bị đọc thành c), phần lớn đã sửa theo quy tắc chính tả nhưng **vẫn có thể còn sót**. Mỗi từ trong tab *Từ vựng* có số trang PDF (`tr.12`) để đối chiếu; bấm ✎ để sửa nghĩa (lưu trong máy, giữ nguyên khi cập nhật dữ liệu vì khoá theo chữ Hán).

16 từ trong danh sách chính thức không có trong PDF (PDF ghi dạng dài hơn, ví dụ 踢足球 thay cho 踢) — xem `tools/report.txt`.

## Câu ví dụ

`tools/sentences/hsk*.tsv` — mỗi dòng: `chữ Hán ⇥ câu 1 ⇥ dịch 1 ⇥ câu 2 ⇥ dịch 2`. Câu do Claude soạn (không có trong sách), hiện có đủ **HSK1–6 (4.993 từ, 9.986 câu)**. Pinyin tự tạo bằng `tools/build_sentences.py` (pypinyin theo ngữ cảnh cả câu + pinyin chính thức của từ HSK + quy tắc cho 得/地/长/只…), script cũng kiểm tra mỗi câu chứa đúng từ. Sửa câu: sửa file .tsv rồi chạy `.venv/Scripts/python build_sentences.py`.

## Tạo lại dữ liệu từ PDF

```sh
cd tools
python -m venv .venv
.venv/Scripts/python -m pip install rapidocr_onnxruntime pymupdf
.venv/Scripts/python -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
.venv/Scripts/python -m pip install --no-deps vietocr && .venv/Scripts/python -m pip install einops pyyaml requests gdown pillow
.venv/Scripts/python ocr_all.py      # OCR 156 trang → tools/raw (≈10 phút, chạy lại thì bỏ qua trang đã có)
.venv/Scripts/python -m pip install pypinyin jieba
.venv/Scripts/python build_data.py   # ghép với danh sách chính thức + áp manual.json / vi_fix.json → src/data/words.json
```

## Kiểm tra

```sh
npm test
npm run build
```
