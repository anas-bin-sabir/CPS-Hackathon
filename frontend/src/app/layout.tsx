import type { Metadata } from "next";
import {
  Geist,
  Geist_Mono,
  Noto_Nastaliq_Urdu,
  Noto_Sans_Arabic,
  Noto_Sans_Bengali,
  Noto_Sans_Devanagari,
  Noto_Sans_Gurmukhi,
} from "next/font/google";
import "./globals.css";
import "./i18n-fonts.css";
import { Providers } from "@/components/shared/providers";
import { THEME_INIT_SCRIPT } from "@/hooks/use-theme";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Nastaliq is the style Urdu readers expect; many phones otherwise fall back to Naskh or boxes.
// Not preloaded, so English-only visitors don't download it.
const nastaliq = Noto_Nastaliq_Urdu({
  variable: "--font-nastaliq",
  subsets: ["arabic"],
  weight: ["400", "700"],
  preload: false,
});

// Script fonts for the other patient languages. Not preloaded: the browser only downloads them
// when a page uses that script. Chinese uses the phone's own CJK font.
const arabic = Noto_Sans_Arabic({ variable: "--font-arabic", subsets: ["arabic"], weight: ["400", "600", "700"], preload: false });
const devanagari = Noto_Sans_Devanagari({ variable: "--font-devanagari", subsets: ["devanagari"], weight: ["400", "600", "700"], preload: false });
const bengali = Noto_Sans_Bengali({ variable: "--font-bengali", subsets: ["bengali"], weight: ["400", "600", "700"], preload: false });
const gurmukhi = Noto_Sans_Gurmukhi({ variable: "--font-gurmukhi", subsets: ["gurmukhi"], weight: ["400", "600", "700"], preload: false });

export const metadata: Metadata = {
  title: "TACIT",
  description: "AI-powered accessible patient communication",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      // The theme script below adds the `dark` class before React hydrates.
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${nastaliq.variable} ${arabic.variable} ${devanagari.variable} ${bengali.variable} ${gurmukhi.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <p
          role="note"
          lang="en"
          dir="ltr"
          className="bg-night px-4 py-2 text-center text-sm font-medium text-white"
        >
          Demo only, don&apos;t enter real medical information.
        </p>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
