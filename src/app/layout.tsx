import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { RoleProvider } from "@/context/RoleContext";
import { AuthGate } from "@/components/AuthGate";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DevPulse - Agile SEPM Analytics & Sprint Board",
  description: "Real-time Agile engineering dashboard, sprint burndown, team velocity, and interactive Kanban board.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full dark`}
    >
      <body className="min-h-full flex flex-col bg-[#09090B] text-zinc-100 font-sans antialiased selection:bg-indigo-500/30 selection:text-indigo-200">
        <RoleProvider>
          <AuthGate>
            <Navbar />
            <main className="flex-1">{children}</main>
          </AuthGate>
        </RoleProvider>
      </body>
    </html>
  );
}
