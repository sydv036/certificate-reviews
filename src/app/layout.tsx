import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Thư viện tài liệu",
  description: "Danh sách tài liệu HTML theo thư mục",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
