import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "周末订单审核排班",
  description: "电商团队周末订单审核排班表"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
