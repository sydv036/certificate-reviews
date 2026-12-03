import { listContentPages } from "@/lib/content";

export const dynamic = "force-dynamic";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default async function HomePage() {
  const pages = await listContentPages();

  return (
    <main className="container">
      <header className="header">
        <h1 className="title">Danh sách tài liệu</h1>
        <p className="subtitle">
          Chọn một mục để mở trực tiếp trên trình duyệt.
        </p>
      </header>

      {pages.length === 0 ? (
        <section className="empty" aria-label="Trống">
          Chưa có thư mục tài liệu nào trong <code>content/</code>.
        </section>
      ) : (
        <section className="grid" aria-label="Các tài liệu hiện có">
          {pages.map((page) => (
            <a key={page.slug} href={`/${page.slug}`} className="card">
              <div className="card-top">
                <span className="slug-badge">/{page.slug}</span>
                <span className="action">Mở →</span>
              </div>
              <h2 className="card-title">{page.title}</h2>
              <span className="card-meta">
                {formatBytes(page.sizeBytes)}
              </span>
            </a>
          ))}
        </section>
      )}
    </main>
  );
}
