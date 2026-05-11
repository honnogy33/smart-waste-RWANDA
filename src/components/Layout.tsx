import { ReactNode } from "react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";

// Waste collection workers background image
const WORKERS_BG = "https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?w=1920&q=80";

export const Layout = ({ children }: { children: ReactNode }) => (
  <div className="min-h-screen flex flex-col relative">
    {/* Global background image - visible on all pages */}
    <div
      className="fixed inset-0 -z-50 bg-cover bg-center bg-no-repeat bg-fixed"
      style={{
        backgroundImage: `url('${WORKERS_BG}')`,
      }}
    />
    {/* Semi-transparent overlay for readability */}
    <div className="fixed inset-0 -z-40 bg-gradient-to-br from-emerald-50/85 via-teal-50/80 to-slate-50/85 dark:from-emerald-950/90 dark:via-teal-950/90 dark:to-slate-950/95" />

    <Navbar />
    <main className="flex-1 relative z-10">{children}</main>
    <div className="relative z-10">
      <Footer />
    </div>
  </div>
);
