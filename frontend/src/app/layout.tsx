import type { Metadata } from "next";
import { Geist, Geist_Mono, Noto_Nastaliq_Urdu } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/shared/providers";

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

export const metadata: Metadata = {
  title: "TACIT",
  description: "AI-powered accessible patient communication",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${nastaliq.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <p
          role="note"
          lang="en"
          dir="ltr"
          className="bg-ink px-4 py-2 text-center text-sm font-medium text-white"
        >
          Demo only, don&apos;t enter real medical information.
        </p>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
