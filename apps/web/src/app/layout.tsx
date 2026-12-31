import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Quiz de festa",
  description: "Jogo de perguntas para a sala, com TV e telemóveis.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-PT">
      <body>{children}</body>
    </html>
  );
}
