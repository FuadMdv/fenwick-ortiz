import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Fenwick & Ortiz CPAs", template: "%s · Fenwick & Ortiz" },
  description: "Tax documents for the 2026 season.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
