import type { Metadata } from "next";
import { clockAttribute } from "@/company/clock";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Fenwick & Ortiz CPAs", template: "%s · Fenwick & Ortiz" },
  description: "The tax season of an accounting office: papers, returns and signatures.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" {...clockAttribute()}>
      <body>{children}</body>
    </html>
  );
}
