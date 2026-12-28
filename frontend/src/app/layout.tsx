import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Monthly Price Forecast",
  description:
    "Anonymized monthly price index forecast using a blend of last price and AR(1) mean reversion.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-white font-sans text-[#142419] antialiased">
        {children}
      </body>
    </html>
  );
}
