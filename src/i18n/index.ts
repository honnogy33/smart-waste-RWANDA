import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Lang = "en" | "rw";

const dict: Record<Lang, Record<string, string>> = {
  en: {
    "nav.home": "Home",
    "nav.report": "Report Waste",
    "nav.schedule": "Schedule Pickup",
    "nav.dashboard": "Dashboard",
    "nav.rewards": "Rewards",
    "nav.admin": "Admin",
    "nav.company": "Company",
    "nav.ussd": "USSD",
    "nav.signin": "Sign In",
    "nav.signout": "Logout",
    "common.language": "Language",
    "common.theme": "Theme",
    "common.pay": "Pay Now",
    "common.cancel": "Cancel",
    "home.cta.report": "Report Waste",
    "home.cta.schedule": "Schedule Pickup",
    "payment.title": "Mobile Money Payment",
    "payment.method": "Payment method",
    "payment.amount": "Amount (RWF)",
    "payment.phone": "Mobile Money number",
    "payment.success": "Payment successful",
    "payment.pending": "Awaiting confirmation...",
    "ussd.title": "USSD Simulator (*123#)",
    "ussd.menu": "Welcome to Smart Waste\n1. Report waste\n2. Check status\n3. Book collection\n0. Exit",
    "company.title": "Company Job Panel",
    "company.empty": "No jobs assigned yet.",
  },
  rw: {
    "nav.home": "Ahabanza",
    "nav.report": "Tanga Raporo",
    "nav.schedule": "Gena Itariki",
    "nav.dashboard": "Imbonerahamwe",
    "nav.rewards": "Ibihembo",
    "nav.admin": "Umuyobozi",
    "nav.company": "Sosiyete",
    "nav.ussd": "USSD",
    "nav.signin": "Injira",
    "nav.signout": "Sohoka",
    "common.language": "Ururimi",
    "common.theme": "Insanganyamatsiko",
    "common.pay": "Ishyura nonaha",
    "common.cancel": "Hagarika",
    "home.cta.report": "Tanga Raporo",
    "home.cta.schedule": "Gena Itariki",
    "payment.title": "Kwishyura Mobile Money",
    "payment.method": "Uburyo bwo kwishyura",
    "payment.amount": "Amafaranga (RWF)",
    "payment.phone": "Nimero ya Mobile Money",
    "payment.success": "Wishyuye neza",
    "payment.pending": "Tegereza kwemezwa...",
    "ussd.title": "Simulasiyo ya USSD (*123#)",
    "ussd.menu": "Murakaza neza kuri Smart Waste\n1. Tanga raporo\n2. Reba aho bigeze\n3. Andika gukusanya\n0. Sohoka",
    "company.title": "Imirimo ya Sosiyete",
    "company.empty": "Nta mirimo iratangwa.",
  },
};

interface I18nState {
  lang: Lang;
  setLang: (l: Lang) => void;
}

export const useI18n = create<I18nState>()(
  persist((set) => ({ lang: "en", setLang: (lang) => set({ lang }) }), { name: "swm-lang" })
);

export const useT = () => {
  const { lang } = useI18n();
  return (key: string) => dict[lang][key] ?? key;
};
