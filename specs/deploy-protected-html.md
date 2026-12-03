# Spec: Deploy các trang HTML theo thư mục, công khai và chống tải về

## 1. Mục tiêu
- Thả thư mục chứa HTML vào `content/` thì tự có URL `/<tên-thư-mục>`. Không sửa code.
- Không cần đăng nhập, ai vào link cũng xem được.
- Làm khó tối đa việc tải file HTML về.

## 2. Giới hạn cần nắm
> [!WARNING]
> Khi không đăng nhập, **không thể chặn tuyệt đối việc tải**. Trình duyệt phải nhận HTML mới hiển thị được, nên ai cũng có thể mở DevTools, xem nguồn trang hoặc dùng công cụ lưu trang.
> Spec này chỉ chặn được: tải bằng "Save As", tải trực tiếp file, cache, nhúng iframe, index Google và bot thông thường.
> Với dữ liệu thật sự bảo mật, **không để trong HTML**. Hãy dùng phương án B (mục 5).

## 3. Kiến trúc
Next.js App Router (đã có trong `package.json`), chạy bằng `next start` trên VPS hoặc Docker. Nên tránh Vercel vì file 4,9 MB vượt giới hạn response ~4,5 MB.

```
reviews_web/
├── content/                   # ngoài public/, không có URL trực tiếp
│   ├── ccd-f/index.html       # chuyển từ CCD-F-offline.html
│   └── <thu-muc-moi>/index.html
├── src/
│   ├── app/
│   │   ├── page.tsx           # danh sách các thư mục (tự động)
│   │   └── [slug]/route.ts    # trả HTML đã xử lý
│   └── lib/
│       ├── content.ts         # quét content/, validate slug
│       └── protect.ts         # chèn script chống tải, set header
```

## 4. Routing theo tên thư mục
1. `content.ts` quét `content/` và lấy các thư mục có `index.html`.
2. `slug` phải khớp `^[a-z0-9-]+$` (chống `../`). Không có trong danh sách thì trả 404.
3. `GET /<slug>` đọc file, chèn lớp bảo vệ (mục 5), rồi trả về.
4. Trang chủ liệt kê các thư mục. Tên hiển thị lấy từ `<title>`.
5. Thêm trang mới: tạo `content/ten-moi/index.html` rồi deploy. Server quét lúc request nên không cần sửa code.

## 5. Chống tải (phương án A: mặc định)
**Header trả về:**
- `Cache-Control: no-store`
- `Content-Disposition: inline`
- `X-Robots-Tag: noindex, nofollow`, kèm `robots.txt` Disallow
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Content-Security-Policy: frame-ancestors 'none'`

**Chống truy cập trực tiếp:**
- Chặn request không có `Sec-Fetch-Dest: document` hoặc dạng tải file.
- Không phục vụ `.html` thô, URL `*.html` trả 404.
- Rate limit theo IP (ví dụ 30 request/phút) để chống tải hàng loạt bằng script.

**Script chèn vào trang (chỉ cản người dùng thường):**
- Chặn chuột phải, `Ctrl+S`, `Ctrl+U`, `Ctrl+P`, F12 và kéo chọn.
- `@media print { body { display:none } }`.
- Watermark nhẹ trên màn hình (IP, thời gian) để dọa và truy vết. Không cần đăng nhập.

**Làm khó đọc mã nguồn (tuỳ chọn):**
- Minify và obfuscate JS/CSS bằng build step.
- Nội dung chính được mã hoá, và script giải mã khi tải trang. Chỉ làm chậm người xem mã, vì khoá nằm trong trang nên vẫn tháo được.

## 6. Phương án B: bảo mật thật cho dữ liệu nhạy cảm
Chọn nếu dữ liệu không được phép lộ:
- HTML chỉ chứa giao diện. Dữ liệu nằm ở server, trả qua API từng phần khi người dùng thao tác.
- Hoặc thêm một mật khẩu truy cập chung (không cần tài khoản), vì có mật khẩu thì mới giải mã và trả nội dung được.
- Hoặc đổi sang định dạng khó sao chép hơn: ảnh hoặc canvas, PDF có watermark.

Chỉ phương án B mới bảo vệ được dữ liệu. Phương án A chỉ chặn người dùng thường.

## 7. Triển khai
- VPS hoặc Docker chạy `next start`. Bật HTTPS, gzip/brotli (file 4,9 MB sẽ nhỏ hơn nhiều khi nén).
- Đặt Cloudflare phía trước để chống bot và rate limit (tuỳ chọn).
- Repo phải **private** nếu `content/` nằm trong git.

## 8. Các bước thực hiện
1. Chuyển `CCD-F-offline.html` vào `content/ccd-f/index.html`.
2. Thêm TypeScript. Viết `content.ts`, `protect.ts`, `[slug]/route.ts`, trang chủ.
3. Cấu hình header và rate limit, đóng gói Docker, deploy.

## 9. Nghiệm thu
- `/ccd-f` hiển thị bình thường, không cần đăng nhập.
- `/CCD-F-offline.html`, `/content/ccd-f/index.html`, `/../` và `/%2e%2e/` đều trả 404.
- Tạo `content/test/index.html` thì `/test` truy cập được mà không sửa code.
- Response có đủ header ở mục 5. Chuột phải, Ctrl+S, Ctrl+P bị chặn.
- Gọi hơn 30 request/phút thì bị 429.

## 10. Cần bạn xác nhận
1. Dữ liệu trong HTML nhạy cảm đến đâu? Nếu cao, tôi khuyến nghị phương án B với mật khẩu chung.
2. Deploy ở VPS/Docker hay Vercel?
