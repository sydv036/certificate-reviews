function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderMessagePage(title: string, heading: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100dvh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: #f8fafc;
      color: #0f172a;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      line-height: 1.5;
    }
    .card {
      width: 100%;
      max-width: 440px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 24px 20px;
      text-align: center;
      box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);
    }
    h1 {
      margin: 0 0 10px;
      font-size: 1.25rem;
      font-weight: 700;
      color: #0f172a;
    }
    p {
      margin: 0 0 18px;
      font-size: 0.95rem;
      color: #475569;
    }
    a.btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      padding: 0 18px;
      border-radius: 10px;
      background: #16a34a;
      color: #ffffff;
      font-weight: 600;
      font-size: 0.95rem;
      text-decoration: none;
    }
    a.btn:hover { background: #15803d; }
  </style>
</head>
<body>
  <main class="card">
    <h1>${escapeHtml(heading)}</h1>
    <p>${escapeHtml(body)}</p>
    <a class="btn" href="/">Về trang chủ</a>
  </main>
</body>
</html>`;
}

export function renderForbiddenHtml(): string {
  return renderMessagePage(
    "403 · Không thể truy cập",
    "Không thể mở trang bằng cách này",
    "Hãy mở link trực tiếp bằng trình duyệt (Safari, Chrome...) trên thiết bị của bạn."
  );
}

export function renderRateLimitHtml(retryAfterSeconds: number): string {
  return renderMessagePage(
    "429 · Quá nhiều yêu cầu",
    "Bạn thao tác hơi nhanh",
    `Vui lòng chờ khoảng ${retryAfterSeconds} giây rồi tải lại trang.`
  );
}
