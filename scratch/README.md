# Trình soạn Scratch trên CBNoj

Trình soạn **TurboWarp** (scratch-gui, GPL-3.0) tự host ở `https://chuyenbacninh.io.vn/scratch/`, nhúng trong trang bài tập khi chọn ngôn ngữ **Scratch** (`SCRATCH`, nộp file `.sb3`, chấm bằng judge2/`scratch-run`).

| Thành phần | Vị trí |
|---|---|
| Bản dựng (tĩnh) | `/home/vnojsite/scratch/` (ngoài repo, dựng lại được) |
| Mã nguồn trình soạn + node_modules | `/home/vnojsite/claude-work/scratch-build/gui` (clone TurboWarp/scratch-gui) |
| Script dựng | `scratch/build-scratch.sh` (cần ~3 GB RAM → chạy bằng `systemd-run` có `MemoryMax`, xem đầu script) |
| Cầu nối postMessage (chèn vào `editor.html`) | `scratch/cbn-bridge.js` |
| nginx | `scratch/nginx-scratch.conf` (đã chèn vào `/etc/nginx/snippets/cbnoj-site.conf`) |
| Giao diện trong trang bài tập | `templates/problem/scratch-ws.html` (include trong `problem-ws.html`) |

## Cách hoạt động
- Trang bài tập tạo iframe `sandbox="allow-scripts allow-downloads allow-modals allow-popups allow-pointer-lock allow-forms"` (KHÔNG có `allow-same-origin`) và nginx gắn thêm `Content-Security-Policy: sandbox ...` cho `/scratch/*` → trình soạn chạy ở origin `null`, không đọc được cookie/phiên của site (dự án Scratch có thể chứa tiện ích không sandbox).
- Giao tiếp bằng `postMessage` (`export`, `load`, `ping`; sự kiện `ready`, `changed`). Nút "Gửi bài giải" xuất `.sb3` từ trình soạn → gắn vào ô tệp `#file_upload` → gửi form như nộp file thường. Bản nháp tự lưu vào `localStorage` của trang cha (khóa `ws:scratch:<mã bài>`, ≤3 MB).
- Hai chỗ vá so với bản gốc: (1) bỏ kiểm tra "Invalid TurboWarp Embed" (trình soạn mặc định từ chối chạy trong iframe); (2) `cbn-bridge.js` chèn đầu `<head>` của `editor.html`, thay `localStorage` bằng bộ nhớ tạm và ẩn các nút dẫn ra ngoài.

## Chế độ "chỉ viết code"
`cbn-bridge.js` ẩn menu TurboWarp, tab Trang phục/Âm thanh và ba lô (CSS `#cbn-lean`), theo sáng/tối của trang (`?cbn_theme=`), và trang cha thu nhỏ khung khi hẹp hơn 1100px. Sửa bridge xong phải copy sang `/home/vnojsite/scratch/` và đổi `?v=<md5 8 ký tự>` trong `editor.html` (Cloudflare cache JS).

## Dựng lại / nâng cấp
1. Chạy lệnh `systemd-run ...` ghi ở đầu `build-scratch.sh` (không chạy trong cgroup phiên Claude: giới hạn 2 GB sẽ giết `npm`/webpack). ~8 phút, giảm RAM bằng `terser parallel:1`.
2. Script tự thay `/home/vnojsite/scratch/` (bản cũ để ở `scratch.old`). Không cần restart site; Cloudflare cache JS tối đa 1 ngày.
3. Nâng cấp = `git -C .../gui pull` (hoặc xóa `gui` để clone lại) rồi chạy lại.

## Giấy phép / nguồn
GPL-3.0; `LICENSE-turbowarp-scratch-gui.txt` và `SOURCE.txt` nằm trong `/home/vnojsite/scratch/`; chân khung soạn có liên kết tới TurboWarp. Tên "TurboWarp" thuộc chủ dự án (xem `TRADEMARK` trong repo gốc).

## Hạn chế đã biết
- Chỉ có trong bố cục bài tập mới (`problem-ws.html`), chưa có ở trang nộp cũ.
- "Chạy thử" của Scratch chạy ngay trong trình duyệt (VM thứ hai không sân khấu, lệnh `run` của bridge), không qua `problem_run`/judge; bộ nhớ không đo được (hiện chỉ thời gian).
- Cần `/scratch/` truy cập được từ mạng học sinh (tự host nên không phụ thuộc CDN ngoài); khung soạn dùng hết chiều ngang (đã ẩn cột sân khấu, gỡ min-width), có nút "Phóng to trình soạn".
- Lỗi vặt trong console: `StorageManager.persist` (iframe sandbox) — vô hại.
