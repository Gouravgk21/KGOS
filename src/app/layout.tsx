import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import ClientShell from "@/components/layout/ClientShell";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "KGOS X INFINITY — Kumar Gourav Operating System",
  description:
    "The world's most advanced personal enterprise platform — unifying Founder Intelligence, Food Science, Research, Exam Preparation, Brand Building, and Knowledge Management for Kumar Gourav.",
  keywords: [
    "KGOS",
    "Kumar Gourav",
    "Aqua Colloids",
    "Food Science",
    "Hydrocolloid",
    "Founder OS",
    "Enterprise Dashboard",
  ],
  authors: [{ name: "Kumar Gourav" }],
  creator: "Kumar Gourav",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "KGOS X INFINITY",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#171717",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const htmlClass = `${inter.variable} ${jetbrainsMono.variable} h-full antialiased`;

  return (
    <html lang="en" className={htmlClass}>
      <body className="h-full font-sans overflow-hidden" style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)' }}>
        <a href="#main-content" className="skip-nav">Skip to main content</a>
        <ClientShell>{children}</ClientShell>
      </body>
    </html>
  );
}
