"use client";

import "./globals.css";
import { SessionProvider } from "@/context/session";
import { useEffect } from "react";
import Sonner from "@/components/others/sonner";
import { DeleteModalProvider } from "@/context/delete-modal";
import { GlobalSelectProvider } from "@/components/others/mui/select";
import { ModalProvider } from "@/context/modal";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js");
    }
  }, []);

  return (
    <html lang="en">
      <body cz-shortcut-listen="true" suppressHydrationWarning>
        <SessionProvider>
          <Sonner>
            <ModalProvider>
              <DeleteModalProvider>
                <GlobalSelectProvider>{children}</GlobalSelectProvider>
              </DeleteModalProvider>
            </ModalProvider>
          </Sonner>
        </SessionProvider>
      </body>
    </html>
  );
}
