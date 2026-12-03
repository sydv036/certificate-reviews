# Spec: Sửa lỗi 403 khi mở trang HTML trên điện thoại

## 1. Hiện tượng
Mở `/ccd-f` trên điện thoại thì nhận `403 Forbidden`. Trên máy tính thì bình thường.

## 2. Nguyên nhân (đã tái hiện)
Nguyên nhân nằm ở hàm `isBlockedDownloadRequest()` trong [protect.ts](file:///e:/TAI_LIEU_HOC_TAP/Review_Claude_Certificates/reviews_web/src/lib/protect.ts), được gọi từ [route.ts](file:///e:/TAI_LIEU_HOC_TAP/Review_Claude_Certificates/reviews_web/src/app/%5Bslug%5D/route.ts).

Hàm này đang chặn request nếu:
1. **Thiếu header `Sec-Fetch-Dest`** (chế độ strict mặc định, `STRICT_FETCH_DEST !== "false"`), hoặc
2. `Sec-Fetch-Dest` có giá trị khác `document`, hoặc
3. Header `Accept` **không chứa** `text/html`.

Nhiều trình duyệt trên điện thoại không gửi các header này đúng như hàm yêu cầu:

| Trường hợp | Kết quả khi chạy thử |
|---|---|
| Chrome desktop / Android (`Sec-Fetch-Dest: document`) | 200 |
| **iOS Safari dưới 16.4** (và Chrome/Firefox trên iOS cùng nền WebKit) không gửi `Sec-Fetch-*` | **403** |
| **Trình duyệt trong app** (Zalo, Facebook, Messenger, TikTok...) thường không gửi `Sec-Fetch-*`, `Accept: */*` | **403** |
| Điều hướng có `Sec-Fetch-Dest: document` nhưng `Accept: */*` | **403** |
| Prefetch (`Sec-Fetch-Dest: empty`) | **403** |

Điểm quan trọng: **link người dùng gửi cho nhau qua Zalo/Messenger sẽ mở bằng WebView trong app**, nên đây là nhóm bị ảnh hưởng nặng nhất. Kết luận: điều kiện chặn đang quá chặt, loại nhầm người dùng thật.

> [!NOTE]
> Lỗi 429 (rate limit) là một mã khác. Điện thoại dùng 4G thường dùng chung IP (CGNAT) nên có thể bị 429 khi nhiều người cùng IP vào, nhưng đó không phải 403. Spec này cũng đề xuất nới ngưỡng ở mục 3.3.

## 3. Thiết kế sửa

### 3.1. Đổi nguyên tắc: chặn "chắc chắn là tải", không chặn "thiếu bằng chứng là trình duyệt"
Hàm chỉ chặn khi có dấu hiệu rõ ràng, bỏ điều kiện "thiếu header thì chặn".

```ts
export function isBlockedDownloadRequest(headers: Headers): boolean
```
Quy tắc mới (thứ tự kiểm tra):
1. Nếu có `Sec-Fetch-Dest`:
   - `document` → **cho qua**.
   - `iframe`, `frame`, `embed`, `object` → chặn (chống nhúng; đã có `X-Frame-Options`).
   - `empty`, `script`, `style`, `image`, `font`... (gọi bằng fetch/XHR/script) → chặn.
2. Nếu **không** có `Sec-Fetch-Dest` (iOS cũ, WebView): **cho qua**, rồi dựa vào các lớp khác (rate limit, header, watermark).
3. Bỏ hẳn điều kiện bắt buộc `Accept` chứa `text/html`.
4. Chặn thêm các User-Agent công cụ tải rõ ràng: `curl`, `wget`, `python-requests`, `httpie`, `Go-http-client`, `libwww-perl`, `scrapy`, `aiohttp` (so khớp không phân biệt hoa thường). Đây chỉ là rào nhẹ, vì UA giả được dễ dàng.
5. Request HEAD và OPTIONS trả mã phù hợp thay vì 403.

Biến môi trường `STRICT_FETCH_DEST=true` giữ lại như công tắc cho ai muốn chế độ chặt (mặc định **false**).

### 3.2. Phân biệt rõ mã lỗi và thông báo
- 403 trả về trang HTML ngắn có thông báo tiếng Việt ("Không thể mở trang bằng cách này. Hãy mở link trực tiếp bằng trình duyệt") thay vì chữ `Forbidden` trơn, để người dùng biết cách xử lý.
- Ghi log (console) lý do chặn: `reason`, `ua` rút gọn, `sec-fetch-dest`, để lần sau có số liệu thay vì phải đoán.

### 3.3. Rate limit thân thiện với mạng di động
- Tăng mặc định từ 30 lên **60 request/phút/IP** (`RATE_LIMIT_MAX`), vì nhiều điện thoại dùng chung IP 4G.
- Trang `/ccd-f` nặng 4,9 MB, mỗi lần tải lại là một request, nên 60/phút vẫn đủ chặn script tải hàng loạt.
- Phần 429 trả thêm trang thông báo thân thiện, giữ `Retry-After`.

### 3.4. Bảo đảm chống tải vẫn còn
Các lớp sau vẫn giữ nguyên, nên việc nới lỏng ở mục 3.1 không làm mất khả năng bảo vệ chính:
- `content/` ngoài `public/`, URL `*.html` trả 404.
- Header `no-store`, `X-Frame-Options: DENY`, CSP, `noindex`.
- Watermark IP và thời gian, script chặn chuột phải, Ctrl+S, in.
- Rate limit theo IP.

> [!WARNING]
> Việc bỏ điều kiện "bắt buộc Sec-Fetch-Dest" có nghĩa là công cụ như `curl` giả thêm header `Sec-Fetch-Dest: document` đã vượt qua được. Điều này **không thay đổi**: header này trước giờ cũng giả được. Chặn tuyệt đối việc tải khi không đăng nhập là không khả thi (đã nêu trong spec đầu tiên).

## 4. Các file thay đổi
| File | Thay đổi |
|---|---|
| `src/lib/protect.ts` | Viết lại `isBlockedDownloadRequest()` thành hàm trả về lý do (`{ blocked, reason }`), thêm danh sách UA bị chặn |
| `src/app/[slug]/route.ts` | Dùng kết quả mới, log lý do, trả HTML thông báo cho 403 và 429, xử lý HEAD |
| `src/lib/rate-limit.ts` | Mặc định 60 request/phút |
| `src/lib/messages.ts` (mới) | HTML thông báo lỗi 403, 429 (tiếng Việt, mobile-first) |

## 5. Kiểm thử và nghiệm thu
Chạy lại bộ test header ở mục 2 (đã có script chạy thử), kỳ vọng:

| Trường hợp | Kỳ vọng |
|---|---|
| Chrome desktop và Android (`Sec-Fetch-Dest: document`) | 200 |
| iOS Safari cũ (không `Sec-Fetch-*`) | **200** |
| WebView Zalo/Facebook (`Accept: */*`, không `Sec-Fetch-*`) | **200** |
| Điều hướng có `Sec-Fetch-Dest: document`, `Accept: */*` | **200** |
| `Sec-Fetch-Dest: empty` / `script` / `iframe` | 403 (kèm trang thông báo) |
| `curl`, `wget`, `python-requests` (không giả UA) | 403 |
| Gọi hơn 60 request/phút từ cùng IP | 429 (kèm trang thông báo) |
| `/CCD-F-offline.html`, `/content/ccd-f/index.html` | 404 |

Kiểm tra thật:
- [ ] Mở link bằng iPhone Safari, Chrome Android và trong Zalo hoặc Messenger đều vào được trang.
- [ ] Triển khai lên môi trường thật rồi test lại, vì CDN hoặc proxy (Vercel, Cloudflare) có thể thêm bớt header.
- [ ] `npm run typecheck` và `npm run build` pass.

## 6. Lưu ý khi deploy
- Nếu có Cloudflare hoặc proxy khác phía trước, kiểm tra nó không tự thêm chặn bot gây 403 (khác với 403 từ code ở đây). Dấu hiệu: trang 403 là HTML của Cloudflare, không phải chữ `Forbidden` của app.
- Nếu sau khi sửa vẫn 403 trên một thiết bị cụ thể, xem log mục 3.2 để biết `reason`.

## 7. Cần bạn xác nhận
1. Bạn gặp 403 ở trình duyệt nào: Safari iPhone, Chrome Android, hay mở link trong Zalo/Messenger? (Cho biết để đối chiếu với bảng nguyên nhân.)
2. Đang chạy trên Vercel hay máy local? Nếu trên Vercel thì có dùng tính năng chặn bot (Firewall) nào không?
3. Có đồng ý chặn thêm theo User-Agent công cụ tải (`curl`, `wget`...) không?
