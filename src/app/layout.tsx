import type { Metadata, Viewport } from "next";
import { Inter, Pixelify_Sans } from "next/font/google";
import "./globals.css";

const pixel = Pixelify_Sans({ subsets: ["latin"], variable: "--font-pixel", weight: ["400", "500", "600", "700"] });
const inter = Inter({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "DevGarden — Your GitHub grows here",
  description: "Turn your coding journey into a living pixel-art garden. Every contribution helps your world grow.",
  openGraph: { title: "DevGarden", description: "Your GitHub activity grows a living garden." },
};

export const viewport: Viewport = { themeColor: "#07140f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${pixel.variable} ${inter.variable}`}>
      <body>{children}</body>
    </html>
  );
}
