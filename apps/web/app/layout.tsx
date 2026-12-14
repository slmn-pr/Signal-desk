import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "SignalDesk — Customer feedback and roadmap",
  description:
    "Collect product feedback, prioritize requests, and share development progress with your users.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}