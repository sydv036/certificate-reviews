# Spec: Xóa header điều hướng của trang HTML và tối ưu cho điện thoại

## 1. Mục tiêu
- Xóa header của website gốc (Trang chủ, Chứng chỉ, Bảng thành tích, Blog, đổi ngôn ngữ VI/EN, giỏ hàng, menu tài khoản "Nguyễn Trần Thành Duy").
- Trang `/ccd-f` hiển thị tốt trên điện thoại (360 đến 430 px), tablet và desktop.
- Không sửa file gốc `content/ccd-f/index.html`. Phần xử lý nằm trong code của app nên áp dụng được cho các trang thêm sau.

## 2. Hiện trạng (đã phân tích file HTML)
File có **2 thẻ `<header>`**, là hai thứ khác nhau:

| # | Selector | Nội dung | Xử lý |
|---|---|---|---|
| 1 | `header.stitch-shared-header` (nằm trước `<main id="main-content">`) | Logo Practice Cert, nav 4 mục, VI/EN, giỏ hàng, menu tài khoản | **Xóa** |
| 2 | `header.practice-session-header` (nằm trong `<main>`) | Nhãn `CCDV-F`, tên bài thi, chế độ luyện thi | **Giữ**, vì là phần của bài thi (xem câu hỏi mục 8) |

Các điểm phụ thuộc cần xử lý khi xóa header #1:
- Biến CSS `--stitch-exam-header-height` được JS tính từ chiều cao header #2 (qua `ResizeObserver`). Biến này vẫn đúng sau khi xóa header #1. JS chọn `[data-stitch-session] header`, tức header #2, nên **không bị ảnh hưởng**.
- Header #1 và #2 đều `sticky top-0`. Sau khi xóa header #1 thì chỉ còn header #2 dính ở đầu trang. Các chỗ đang tính offset theo cả hai header cần kiểm tra lại (`aside.practice-session-sidebar` dùng `sticky top-24`, `scroll-margin-top`, `#questionCanvas padding-top` trên mobile).
- Trong file có khoảng 51 chỗ nhắc `stitch-shared-header` (CSS và biến thể `stitch-focus-shell`). Những chỗ này vô hại khi header không còn, và **không xóa** để tránh làm hỏng phần còn lại.
- Có 11 thẻ `<style>`, 13 thẻ `<script>` và đã có media query ở các mốc 576, 768, 992, 1200 và 1400 px.

## 3. Thiết kế

### 3.1. Xóa header (phía server)
Thêm `src/lib/transform.ts`, gọi trước `injectProtection` trong [route.ts](file:///e:/TAI_LIEU_HOC_TAP/Review_Claude_Certificates/reviews_web/src/app/%5Bslug%5D/route.ts):

```ts
export function removeSiteHeader(html: string): string
```
- Xóa khối `<header class="stitch-shared-header ...">...</header>`. Do trong header có `<nav>` và `<details>` lồng nhau, không dùng regex lười `.*?` đơn giản. Cách làm: tìm vị trí mở thẻ có class `stitch-shared-header`, rồi tìm `</header>` đầu tiên sau đó. Header #1 không chứa `<header>` lồng bên trong nên cách này an toàn.
- Nếu không tìm thấy thì trả nguyên văn, không báo lỗi (trang khác có thể không có header này).
- Trang khác dùng chung một logic nhưng có thể bật hoặc tắt bằng `content/<slug>/meta.json`: `{ "removeSiteHeader": true }`. Mặc định **bật**.
- Chạy trên chuỗi 4,9 MB chỉ tốn vài ms, không cần cache.

Ngoài ra, thêm CSS dự phòng vào lớp chèn để chắc chắn header không hiện nếu có script tự dựng lại:
```css
.stitch-shared-header { display: none !important; }
```

### 3.2. Responsive cho điện thoại
Thêm một khối `<style data-mobile-fix>` vào cuối `<head>` (cùng nơi `protect.ts` chèn style), nội dung theo từng nhóm. Các giá trị chỉ là điểm xuất phát, cần chỉnh theo kết quả kiểm tra trực quan ở mục 5.

1. **Không tràn ngang**: `html, body { max-width: 100%; overflow-x: hidden; }` và `img, svg, video, table, pre { max-width: 100%; }`. `pre` và `code` dài chuyển sang `overflow-x: auto` trong khung riêng, không làm cả trang cuộn ngang.
2. **Header bài thi (#2) gọn**: dưới 640 px thì giảm padding còn 8 đến 12 px, ẩn dòng mô tả phụ, tiêu đề 1 dòng và rút gọn bằng dấu `…`.
3. **Thanh tiến độ và bộ lọc** (`.practice-study-overview`): các nút lọc (Tất cả, Câu sai, Đánh dấu, Chưa trả lời) cho xuống dòng hoặc cuộn ngang trong chính hàng đó. Nút "Đặt lại tiến độ" rộng 100%. Chiều cao nút tối thiểu 44 px.
4. **Sidebar bản đồ câu hỏi**: dưới 992 px thì **không sticky**, dùng drawer đã có sẵn (`data-session-drawer`) và nút `data-session-drawer-toggle`. Đảm bảo nút mở được bằng một chạm.
5. **Khu câu hỏi**: padding 12 đến 16 px, cỡ chữ nội dung tối thiểu 16 px (tránh iOS tự zoom), các đáp án A/B/C/D là vùng bấm cao tối thiểu 44 px với khoảng cách 8 px.
6. **Thanh điều hướng dưới** (`.practice-mobile-navigation`): giữ cố định ở đáy, thêm `padding-bottom: env(safe-area-inset-bottom)` để không bị che bởi thanh home của iPhone. Phần nội dung có `padding-bottom` đủ lớn để không bị thanh này che.
7. **Offset khi cuộn**: `scroll-margin-top: calc(var(--stitch-exam-header-height) + 12px)` cho câu hỏi. Sidebar `top` tính theo `--stitch-exam-header-height + 16px` thay vì cố định `top-24`, vì header #1 đã bị xóa.
8. **Watermark** (từ `protect.ts`): trên màn hình dưới 640 px giảm còn 2 cột × 5 hàng và cỡ chữ 11 px, vẫn `pointer-events: none` để không chặn cảm ứng.
9. **Chặn chọn và sao chép**: `user-select: none` đã có sẵn trong `protect.ts`. Trên mobile giữ nguyên, riêng ô nhập liệu vẫn cho phép nhập.
10. **Tôn trọng `prefers-reduced-motion`**: giữ nguyên các tắt animation đã có trong file.

Viewport meta đã đúng (`width=device-width, initial-scale=1.0`), không cần sửa. Không thêm `user-scalable=no` vì ảnh hưởng truy cập.

## 4. Các file thay đổi
| File | Thay đổi |
|---|---|
| `src/lib/transform.ts` (mới) | `removeSiteHeader()`, đọc `meta.json` (tuỳ chọn) |
| `src/lib/mobile-css.ts` (mới) | Xuất chuỗi CSS ở mục 3.2 |
| `src/lib/protect.ts` | Gộp chèn CSS responsive, chỉnh watermark theo kích thước màn hình |
| `src/app/[slug]/route.ts` | Gọi `removeSiteHeader` trước `injectProtection` |
| `src/lib/content.ts` | Đọc `meta.json` (nếu có) |

Không động vào `content/ccd-f/index.html`.

## 5. Kiểm thử và nghiệm thu
Chạy `npm run build && npm start`, mở `/ccd-f` rồi kiểm tra bằng DevTools (chế độ thiết bị) ở các độ rộng **360, 390, 430, 768, 1280 px** và bằng một điện thoại thật nếu có.

- [ ] Không còn phần tử `header.stitch-shared-header` trong DOM. Không còn chữ "Trang chủ / Chứng chỉ / Bảng thành tích / Blog", VI/EN, giỏ hàng, tên tài khoản.
- [ ] Header bài thi (`CCDV-F`) vẫn hiển thị, không bị cắt hay đè lên nội dung.
- [ ] Không có thanh cuộn ngang ở mọi độ rộng trên (`document.documentElement.scrollWidth <= innerWidth`).
- [ ] Chọn đáp án, đánh dấu, lọc câu hỏi, mở drawer bản đồ câu, nộp bài đều hoạt động sau khi xóa header.
- [ ] Bấm số câu trong bản đồ thì cuộn tới đúng câu, và tiêu đề câu không bị header dính đè.
- [ ] Mọi nút và vùng chạm tối thiểu 44×44 px, chữ nội dung không nhỏ hơn 16 px trên mobile.
- [ ] Thanh điều hướng dưới không che nội dung cuối trang và không bị thanh home iPhone che.
- [ ] Các header bảo mật, watermark, chặn chuột phải và rate limit từ lần triển khai trước vẫn hoạt động.
- [ ] `npm run typecheck` và `npm run build` đều pass.
- [ ] Trang khác (thêm thử `content/test/index.html` không có header đó) vẫn mở bình thường.

## 6. Rủi ro và lưu ý
- Cấu trúc HTML là bản lưu offline của website khác. Nếu tên class đổi ở bản lưu sau thì hàm xóa sẽ không tìm thấy header. Hàm bỏ qua êm và phần CSS dự phòng cũng không còn tác dụng. Khi thêm bản lưu mới nên kiểm tra lại.
- Sau khi xóa header, trong trang vẫn còn một số liên kết trỏ về `practice-cert.maithienan.com` (ví dụ `data-stitch-go`, nút điều hướng sau khi nộp bài). Đây là phạm vi riêng, chưa xử lý ở spec này.
- Chặn Ctrl+C và chọn văn bản có thể gây bất tiện cho người học, cân nhắc nếu cần.

## 7. Thứ tự thực hiện
1. Viết `transform.ts` và nối vào `route.ts`. Kiểm tra header đã mất.
2. Rà lại các offset sticky, scroll-margin ở desktop.
3. Viết `mobile-css.ts` theo từng nhóm ở mục 3.2, kiểm tra từng độ rộng.
4. Chỉnh watermark, chạy toàn bộ checklist mục 5.

## 8. Cần bạn xác nhận
1. Header bài thi (`CCDV-F`, tên bài, chế độ luyện thi) **giữ lại** hay xóa luôn? Mặc định trong spec là giữ.
2. Có cần cho phép bật hoặc tắt việc xóa header riêng cho từng thư mục (`meta.json`), hay áp dụng cho mọi trang?
