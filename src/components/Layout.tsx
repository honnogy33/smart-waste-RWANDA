import { ReactNode } from "react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { WasteAssistant } from "./WasteAssistant";
import wasteCollectionImage from "@/assets/hero-eco.jpg";
import ussdPhoneImage from "@/assets/ussd-phone.jpg";

export const Layout = ({ children }: { children: ReactNode }) => (
  <div className="min-h-screen flex flex-col relative">
    <div className="site-background fixed inset-0 -z-50" aria-hidden="true">
      <div className="site-background__scene site-background__scene--collection" style={{ backgroundImage: `url('${wasteCollectionImage}')` }} />
      <div className="site-background__scene site-background__scene--ussd" style={{ backgroundImage: `url('${ussdPhoneImage}')` }} />
      <div className="site-background__wash" />
    </div>

    <Navbar />
    <main className="flex-1 relative z-10">{children}</main>
    <div className="relative z-10">
      <Footer />
    </div>
    <WasteAssistant />
  </div>
);
