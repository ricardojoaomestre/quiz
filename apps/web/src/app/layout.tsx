import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Quiz de festa",
  description: "Jogo de perguntas para a sala, com TV e telemóveis.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-PT">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: 'if(typeof globalThis==="undefined"){window.globalThis=window;}',
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
