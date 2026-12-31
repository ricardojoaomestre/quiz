import type { ReactNode } from "react";
import { Fredoka, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const fredoka = Fredoka({ subsets: ["latin"], weight: ["500", "600", "700"], display: "swap", variable: "--font-display" });
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
  variable: "--font-ui",
});

export const metadata = {
  title: "Quiz de festa",
  description: "Jogo de perguntas para a sala, com TV e telemóveis.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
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
      <body className={fredoka.variable + " " + jakarta.variable}>{children}</body>
    </html>
  );
}
