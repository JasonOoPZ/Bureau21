import type { Metadata, Viewport } from "next";
import { Orbitron, Space_Grotesk } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-body",
});

const orbitron = Orbitron({
  subsets: ["latin"],
  variable: "--font-display",
});

export const metadata: Metadata = {
  title: "Bureau 21",
  description: "A browser-first sci-fi MMORPG",
};

// "cover" lets fixed bottom UI (the mobile tab bar) read env(safe-area-inset-*)
// so it can sit clear of the iOS home indicator.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const theme = cookieStore.get("bureau21-theme")?.value ?? "original";

  return (
    <html lang="en" data-theme={theme === "original" ? undefined : theme}>
      <body className={`${spaceGrotesk.variable} ${orbitron.variable}`}>
        {children}
      </body>
    </html>
  );
}
