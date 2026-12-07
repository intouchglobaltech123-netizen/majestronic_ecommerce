import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "./globals.css";
import "./ux.css";
import { BRAND } from "@/lib/brand";
import { AddedPanel, StoreProvider, ToastView } from "@/components/store/StoreProvider";
import { NavProgress } from "@/components/layout/NavProgress";
import { BodyState, ChromeProvider, Header, LegacyHashRedirect, Utilbar } from "@/components/layout/Chrome";
import { Footer, WhatsAppFloat } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/layout/CartDrawer";
import { Effects } from "@/components/home/Effects";

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.site),
  title: { default: "MAJESTRONICZ – DIY electronic components, robotics kits and STEM kits", template: "%s – MAJESTRONICZ" },
  description: "Majestronicz, Erode: Arduino and ESP32 boards, sensors, modules, tools, robotics kits and STEM kits. Cash on Delivery across India.",
  icons: { icon: "/logo-mark.png" },
  openGraph: {
    type: "website",
    siteName: "MAJESTRONICZ",
    title: "MAJESTRONICZ – DIY electronics, robotics and STEM kits",
    description: "Arduino and ESP32 boards, sensors, modules, tools, robotics kits and STEM kits. Cash on Delivery across India.",
    images: ["/rc-car.webp"],
  },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,800&family=DM+Sans:wght@400;500;700&family=JetBrains+Mono:wght@400;500&family=Poppins:wght@700&family=VT323&display=swap"
        />
      </head>
      <body>
        <StoreProvider>
          <ChromeProvider>
            <Header />
            <main id="main">
              <Utilbar />
              {children}
            </main>
            <Footer />
            <WhatsAppFloat />
            <ToastView />
            <AddedPanel />
            <Suspense>
              <NavProgress />
            </Suspense>
            <CartDrawer />
            <BodyState />
            <Effects />
            <Suspense>
              <LegacyHashRedirect />
            </Suspense>
          </ChromeProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
