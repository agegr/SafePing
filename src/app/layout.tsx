import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "报平安",
  description: "住户安全状态查看平台",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-slate-50">{children}</body>
    </html>
  );
}

