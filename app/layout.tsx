import type { Metadata } from "next";
import { Inter } from "next/font/google";
import GravityGrid from "../components/GravityGrid";
import { getSiteConfig } from "../lib/site";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const { site } = await getSiteConfig();

  return {
    metadataBase: new URL(site.url),
    title: site.name,
    description: site.metaDescription,
    icons: {
      icon: "/favicon.png",
      shortcut: "/favicon.png",
      apple: "/favicon.png",
    },
    openGraph: {
      title: site.name,
      description: site.metaDescription,
      url: site.url,
      siteName: site.name,
      locale: "en_US",
      type: "website",
      images: [
        {
          url: "/logo.webp",
          width: 512,
          height: 512,
          alt: `${site.name} logo`,
        },
      ],
    },
    twitter: {
      card: "summary",
      title: site.name,
      description: site.metaDescription,
      images: ["/logo.webp"],
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body
        className={`${inter.className} min-h-screen text-zinc-100 antialiased`}
      >
        <GravityGrid />
        {children}
      </body>
    </html>
  );
}
