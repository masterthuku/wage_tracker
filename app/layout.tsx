import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import { Toaster } from "sonner";

const inter = Inter({
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Wage Tracker",
  description: "Track your workdays efficiently",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <ClerkProvider>
      <html lang="en" className={inter.className}>
        <body className="min-h-full flex flex-col">
          {children}
          <Toaster
            toastOptions={{
              classNames: {
                success: "bg-success! text-success-foreground! border-success!",
              },
            }}
          />
        </body>
      </html>
    </ClerkProvider>
  );
}
