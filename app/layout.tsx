import type { Metadata } from "next";
import "./globals.css";
import { BRAND } from "@/config/brand";
import { Toaster } from "react-hot-toast";
import ErrorBoundary from "@/components/ErrorBoundary";
import BootsChatBubble from "@/components/BootsChatBubble";
import { SpeedInsights } from "@vercel/speed-insights/next";

export const metadata: Metadata = {
  title: BRAND.meta.title,
  description: BRAND.meta.description,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        <ErrorBoundary>
          {children}
        </ErrorBoundary>
        <Toaster position="bottom-right" />
        <BootsChatBubble />
        <SpeedInsights />
      </body>
    </html>
  );
}
