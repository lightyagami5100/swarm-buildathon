import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Synthetic User Swarm — Autonomous Focus Group & Conversion Lab",
  description:
    "Deploy parallel Gemini 2.5 Flash synthetic user personas against any live URL, uncover conversion friction, and simulate revenue lift.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="studio" suppressHydrationWarning>
      <body className="relative min-h-screen bg-canvas font-sans text-label antialiased">
        {/* Ambient Luminous Refraction Mesh behind Liquid Glass Surfaces */}
        <div
          aria-hidden="true"
          className="no-print pointer-events-none fixed inset-0 -z-10 overflow-hidden"
        >
          <div className="ambient-orb-1 animate-auroraSlow absolute -left-28 -top-36 h-[560px] w-[560px] rounded-full blur-3xl" />
          <div
            className="ambient-orb-2 animate-auroraSlow absolute -right-24 top-[14%] h-[500px] w-[500px] rounded-full blur-3xl"
            style={{ animationDelay: "-6s" }}
          />
          <div
            className="ambient-orb-3 animate-auroraSlow absolute bottom-[-160px] left-[28%] h-[520px] w-[520px] rounded-full blur-3xl"
            style={{ animationDelay: "-11s" }}
          />
        </div>
        {children}
      </body>
    </html>
  );
}
