import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "t3.chat clone",
  description: "A t3.chat-inspired chat UI clone.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}

