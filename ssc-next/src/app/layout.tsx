import type { Metadata } from "next";
import { Toaster } from "sonner";
import { Heartbeat } from "@/components/heartbeat";
import "./globals.css";

export const metadata: Metadata = {
  title: "SITCI Election Management",
  description: "SOFTNET Information Technology Center, Inc. — student council election voting and results.",
  icons: { icon: "/favicon.ico" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark h-full">
      <body className="min-h-dvh bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 antialiased">
        <Heartbeat />
        {children}
        <Toaster position="bottom-center" richColors />
      </body>
    </html>
  );
}
