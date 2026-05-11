import { useState, useRef, useEffect } from "react";
import { Layout } from "@/components/Layout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Smartphone, Phone, Signal, Battery, Wifi, MessageCircle, Calendar,
  Camera, Image as ImageIcon, Settings, MapPin, Cloud, Clock,
  Compass, Music, Recycle, ChevronLeft, Leaf, Trash2, X, Mic,
  AlertTriangle, LayoutDashboard, FileText, Users, Gift,
  ChevronRight, User, Square, CheckCircle, ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useAppStore } from "@/store/useAppStore";
import type { WasteType } from "@/store/useAppStore";

const WASTE_MAP: Record<string, WasteType> = {
  "1": "Plastic", "2": "Organic", "3": "Mixed", "4": "E-Waste", "5": "Paper", "6": "Glass",
};

const SCREEN_TEXTS: Record<string, string> = {
  menu: "Smart Waste *123#\n\n1. Report waste\n2. Check status\n3. Book appointment\n4. Community/Umuganda\n5. View rewards/points\n6. Cleanliness map\n7. My profile\n8. Emergency\n9. Help\n0. Exit",
  language: "Choose language:\n\n1. English\n2. Kinyarwanda\n\n0. Back",
  phoneEntry: "Enter your phone number:\n\n(Example: 0781234567)\n\n0. Back",
  report: "Choose waste type:\n1. Plastic\n2. Organic\n3. Mixed\n4. E-Waste\n5. Paper\n6. Glass\n0. Back",
  status: "Enter your request ID:\n(Or press 1 for last request)\n\n0. Back",
  appointment: "Book pickup:\n1. Morning (8-12)\n2. Afternoon (13-17)\n3. Anytime\n\n0. Back",
  community: "Community:\n1. Join Umuganda\n2. View events\n3. Check challenges\n4. Leaderboard\n\n0. Back",
  rewards: "Rewards:\n1. Check my points\n2. View badges\n3. Redeem rewards\n4. Top contributors\n\n0. Back",
  emergency: "⚠ EMERGENCY REPORT\n\n1. Hazardous spill\n2. Blocked drainage\n3. Medical waste\n4. Overflowing dumpster\n0. Back",
  help: "Help:\n1. How to report\n2. Collection schedule\n3. Contact support\n4. About Umuganda\n\n0. Back",
  end: "Thank you for using\nSmart Waste Rwanda.\n\nDial *123# to start over.",
  voiceRecording: "Voice Report\n\nPress and hold\nthe MIC button\nto record your\nwaste report.\n\n0. Back",
};

type PhoneView = "home" | "smartwaste" | "dialer" | "ussd" | "voicecall" | "messages" | "photos";

const Ussd = () => {
  const { user, requests, addRequest, addVoiceReport } = useAppStore();
  const [view, setView] = useState<PhoneView>("home");
  const [history, setHistory] = useState<string[]>([]);
  const [screen, setScreen] = useState<string>("menu");
  const [screenText, setScreenText] = useState<string>(SCREEN_TEXTS.menu);
  const [input, setInput] = useState("");
  const [dialed, setDialed] = useState("*123#");
  const [timeStr, setTimeStr] = useState("");
  const [voiceStep, setVoiceStep] = useState<"intro" | "location" | "waste-type" | "confirm" | "end">("intro");
  const [voiceLocation, setVoiceLocation] = useState("");
  const [voiceWasteType, setVoiceWasteType] = useState<WasteType | "">("");
  const [isListening, setIsListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  // Messages and Photos state
  const [messageText, setMessageText] = useState("");
  const [messageRecipient, setMessageRecipient] = useState("*123#");
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoDescription, setPhotoDescription] = useState("");
  // Language and user info state for USSD
  const [selectedLanguage, setSelectedLanguage] = useState<"en" | "rw">("en");
  const [userPhoneNumber, setUserPhoneNumber] = useState("");
  const [userName, setUserName] = useState("");
  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordedAudio, setRecordedAudio] = useState<string | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const pendingWasteRef = useRef<WasteType | null>(null);
  const appointmentSlotRef = useRef<string>("");
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false }));
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTop = contentRef.current.scrollHeight;
    }
  }, [history, screenText]);

  const goTo = (name: string, text: string) => {
    setScreen(name);
    setScreenText(text);
  };

  const pushHistory = (text: string) => setHistory((h) => [...h, text]);

  const send = async () => {
    const v = input.trim();
    if (!v) return;
    setInput("");
    pushHistory(`> ${v}`);

    switch (screen) {
      case "menu": {
        if (v === "1") goTo("language", SCREEN_TEXTS.language);
        else if (v === "2") {
          const statusText = requests.length === 0
            ? "No requests yet.\n\n0. Back"
            : requests.slice(0, 5).map((r, i) => `${i + 1}. ${r.id.slice(0, 6)} • ${r.status}`).join("\n") + "\n\n0. Back";
          goTo("status", statusText);
        }
        else if (v === "3") goTo("book_date", "Book appointment:\n\n1. Tomorrow Morning\n2. Tomorrow Afternoon\n3. Day after tomorrow\n   Morning\n4. Day after tomorrow\n   Afternoon\n0. Back");
        else if (v === "4") goTo("community", SCREEN_TEXTS.community);
        else if (v === "5") goTo("rewards", SCREEN_TEXTS.rewards);
        else if (v === "6") goTo("map", "Cleanliness Map:\n\nView waste hotspots & clean areas on:\nhttps://smartwaste.gov.rw/map\n\nTop clean sectors:\n1. Muhoza (95%)\n2. Kimironko (92%)\n3. Kagarama (91%)\n\n0. Back");
        else if (v === "7") {
          const profileText = user
            ? `My Profile:\nName: ${user.fullName}\nPoints: ${user.ecoPoints}\nLocation: ${user.sector}, ${user.district}\n\n0. Back`
            : "My Profile:\nPlease sign in to view profile\n\n0. Back";
          goTo("profile", profileText);
        }
        else if (v === "8") goTo("emergency", SCREEN_TEXTS.emergency);
        else if (v === "9") goTo("help", SCREEN_TEXTS.help);
        else if (v === "0") goTo("end", SCREEN_TEXTS.end);
        break;
      }
      case "report": {
        if (v === "0") { goTo("menu", SCREEN_TEXTS.menu); break; }
        const t = WASTE_MAP[v];
        if (t) {
          pendingWasteRef.current = t;
          goTo("report_confirm", `You selected: ${t}\n\n1. Confirm & Submit\n2. Choose different type\n0. Back to menu`);
        }
        break;
      }
      case "report_confirm": {
        const wt = pendingWasteRef.current;
        if (v === "1") {
          if (wt) {
            try {
              await addRequest({
                userId: user?.id ?? "guest",
                fullName: userName || user?.fullName || "Anonymous",
                phone: userPhoneNumber || user?.phone || "N/A",
                province: user?.province || "Kigali",
                district: user?.district || "Gasabo",
                sector: user?.sector || "Kimironko",
                wasteTypes: [wt],
                description: "Submitted via USSD",
              });
            } catch (e) {
              console.error("USSD addRequest error:", e);
            }
          }
          pushHistory(`✓ ${wt} pickup requested`);
          goTo("report_success", `✓ ${wt} pickup requested!\n\nYour request has been received.\nSMS confirmation sent.\n\n0. Back to menu`);
        } else if (v === "2") {
          goTo("report", SCREEN_TEXTS.report);
        } else if (v === "0") {
          pendingWasteRef.current = null;
          goTo("menu", SCREEN_TEXTS.menu);
        }
        break;
      }
      case "report_success": {
        if (v === "0") { pendingWasteRef.current = null; goTo("menu", SCREEN_TEXTS.menu); }
        break;
      }
      case "language": {
        if (v === "1") { setSelectedLanguage("en"); goTo("phoneEntry", "Enter your phone number:\n\n(Example: 0781234567)\n\n0. Back"); }
        else if (v === "2") { setSelectedLanguage("rw"); goTo("phoneEntry", "Injira numero ya telefone:\n\n(Urugero: 0781234567)\n\n0. Gusubira inyuma"); }
        else if (v === "0") goTo("menu", SCREEN_TEXTS.menu);
        break;
      }
      case "phoneEntry": {
        if (v === "0") { goTo("language", SCREEN_TEXTS.language); break; }
        // Validate phone number: must be 10 digits, start with 07, 08, or 09 (Rwanda format)
        const phoneRegex = /^07[0-9]{8}$|^08[0-9]{8}$|^09[0-9]{8}$/;
        if (phoneRegex.test(v)) {
          setUserPhoneNumber(v);
          const namePrompt = selectedLanguage === "en"
            ? "Enter your name:\n\n(Or press 1 to skip)\n\n0. Back"
            : "Injira izina ryawe:\n\n(Cyandika 1 kwirengagiza)\n\n0. Gusubira inyuma";
          goTo("nameEntry", namePrompt);
        } else {
          const errorMsg = selectedLanguage === "en"
            ? "❌ Invalid phone number!\n\nPlease enter a valid 10-digit number\nstarting with 07, 08, or 09\n\nExample: 0781234567\n\nTry again or 0. Back"
            : "❌ Numero ya telefone ntiyavuguye!\n\nInjira numero y'igitsina 10\nitangira na 07, 08, cyangwa 09\n\nUrugero: 0781234567\n\nGerageza nanone cyangwa 0. Gusubira inyuma";
          goTo("phoneEntry", errorMsg);
        }
        break;
      }
      case "nameEntry": {
        if (v === "0") { goTo("phoneEntry", selectedLanguage === "en" ? "Enter your phone number:" : "Injira numero ya telefone:"); break; }
        if (v === "1") { setUserName("Anonymous"); }
        else { setUserName(v); }
        // After collecting info, go to report type selection or voice recording
        const reportPrompt = selectedLanguage === "en"
          ? "Choose report type:\n1. Text Report\n2. Voice Report\n\n0. Back"
          : "Hitamo ubwoko bwo gutanga raporo:\n1. Andika ubutumwa\n2. Vuga ubutumwa\n\n0. Gusubira inyuma";
        goTo("reportType", reportPrompt);
        break;
      }
      case "reportType": {
        if (v === "0") { goTo("nameEntry", selectedLanguage === "en" ? "Enter your name:" : "Injira izina ryawe:"); break; }
        if (v === "1") goTo("report", selectedLanguage === "en" ? SCREEN_TEXTS.report : "Hitamo ubwoko bw'imyanda:");
        if (v === "2") goTo("voiceRecording", selectedLanguage === "en" ? SCREEN_TEXTS.voiceRecording : "Vuga ubutumwa bwawe:\n\nFata mikoro\n\n0. Gusubira inyuma");
        break;
      }
      case "status": {
        if (v === "0") goTo("menu", SCREEN_TEXTS.menu);
        break;
      }
      case "book_date": {
        if (v === "0") { goTo("menu", SCREEN_TEXTS.menu); break; }
        const slotMap: Record<string, string> = {
          "1": "Tomorrow - Morning (8:00-12:00)",
          "2": "Tomorrow - Afternoon (13:00-17:00)",
          "3": "Day after tomorrow - Morning (8:00-12:00)",
          "4": "Day after tomorrow - Afternoon (13:00-17:00)",
        };
        if (slotMap[v]) {
          appointmentSlotRef.current = slotMap[v];
          goTo("book_confirm", `Confirm appointment:\n${slotMap[v]}\n\n1. Yes, confirm\n2. Choose different slot\n0. Back to menu`);
        }
        break;
      }
      case "book_confirm": {
        const slot = appointmentSlotRef.current;
        if (v === "1" && slot) {
          const isTomorrow = slot.includes("Tomorrow");
          const isMorning = slot.includes("Morning");
          const dateOffset = isTomorrow ? 1 : 2;
          const date = new Date(Date.now() + dateOffset * 86400000);
          const timeSlot = isMorning ? "Morning (8:00 - 12:00)" : "Afternoon (13:00 - 17:00)";
          try {
            await addRequest({
              userId: user?.id ?? "guest",
              fullName: userName || user?.fullName || "Anonymous",
              phone: userPhoneNumber || user?.phone || "N/A",
              province: user?.province || "Kigali",
              district: user?.district || "Gasabo",
              sector: user?.sector || "Kimironko",
              wasteTypes: ["Mixed"], scheduledDate: date.toISOString(), timeSlot: timeSlot as any,
            });
          } catch (e) {
            console.error("USSD book error:", e);
          }
          pushHistory(`✓ Appointment: ${slot}`);
          goTo("book_success", `✓ Appointment booked!\n${slot}\n\nSMS reminder will be sent.\n\n0. Back to menu`);
        } else if (v === "2") {
          goTo("book_date", "Book appointment:\n\n1. Tomorrow Morning\n2. Tomorrow Afternoon\n3. Day after tomorrow\n   Morning\n4. Day after tomorrow\n   Afternoon\n0. Back");
        } else if (v === "0") {
          appointmentSlotRef.current = "";
          goTo("menu", SCREEN_TEXTS.menu);
        }
        break;
      }
      case "book_success": {
        if (v === "0") { appointmentSlotRef.current = ""; goTo("menu", SCREEN_TEXTS.menu); }
        break;
      }
      case "emergency": {
        if (v === "0") { goTo("menu", SCREEN_TEXTS.menu); break; }
        const emergencyMap: Record<string, string> = {
          "1": "Hazardous spill",
          "2": "Blocked drainage",
          "3": "Medical waste",
          "4": "Overflowing dumpster",
        };
        if (emergencyMap[v]) {
          pushHistory(`⚠ Emergency: ${emergencyMap[v]}`);
          goTo("emergency_confirm", `⚠ EMERGENCY: ${emergencyMap[v]}\n\n1. Submit emergency report\n2. Go back\n0. Back to menu`);
        }
        break;
      }
      case "emergency_confirm": {
        if (v === "1" && user) {
          await addRequest({
            userId: user.id, fullName: user.fullName, phone: user.phone,
            province: user.province, district: user.district, sector: user.sector,
            wasteTypes: ["Mixed"], description: "EMERGENCY - Submitted via USSD",
          });
          pushHistory("✓ Emergency team dispatched");
          goTo("emergency_success", "✓ Emergency reported!\n\nTeam dispatched ASAP.\nYou will receive SMS updates.\n\n0. Back to menu");
        } else if (v === "2") {
          goTo("emergency", SCREEN_TEXTS.emergency);
        } else if (v === "0") {
          goTo("menu", SCREEN_TEXTS.menu);
        }
        break;
      }
      case "emergency_success": {
        if (v === "0") goTo("menu", SCREEN_TEXTS.menu);
        break;
      }
      case "community": {
        if (v === "0") { goTo("menu", SCREEN_TEXTS.menu); break; }
        if (v === "1") goTo("community_join", "Join Umuganda:\n\nNext event:\nKimironko Cleanup\nJan 31, 8:00 AM\n\n1. Register for this event\n2. View more events\n0. Back");
        if (v === "2") goTo("community_events", "Upcoming Events:\n\n1. Kimironko Cleanup\n   Jan 31, 8:00 AM\n2. Nyamirambo Green Day\n   Jan 31, 7:30 AM\n3. Gasabo Clean-a-thon\n   Feb 28, 8:00 AM\n\n0. Back");
        if (v === "3") goTo("community_challenges", "Active Challenges:\n\n1. Cleanest Sector Cup\n   67/100 reports\n2. Gasabo Cleanup Cup\n   320/500 people\n3. Kigali Zero Waste\n   487/1000 cleanups\n\n0. Back");
        if (v === "4") goTo("community_leaderboard", "Top Contributors:\n\n1. Jean-Pierre M. - 2840 pts\n2. Marie Claire U. - 2150 pts\n3. Patrick K. - 1890 pts\n\nYour rank: View on app\n\n0. Back");
        break;
      }
      case "community_join":
      case "community_events":
      case "community_challenges":
      case "community_leaderboard": {
        if (v === "0") goTo("community", SCREEN_TEXTS.community);
        break;
      }
      case "rewards": {
        if (v === "0") { goTo("menu", SCREEN_TEXTS.menu); break; }
        if (v === "1") {
          const pointsText = user
            ? `Your Points:\nEco Points: ${user.ecoPoints}\nTier: ${user.ecoPoints >= 1000 ? "Eco Hero" : user.ecoPoints >= 500 ? "Gardener" : "Sprout"}\n\nKeep reporting to earn more!\n\n0. Back`
            : "Your Points:\nPlease sign in to view points\n\n0. Back";
          goTo("rewards_points", pointsText);
        }
        if (v === "2") goTo("rewards_badges", "Your Badges:\n\n1. First Step (1 report)\n2. Reporter (10 reports)\n3. Week Warrior (7-day streak)\n\nMore badges available in app\n\n0. Back");
        if (v === "3") goTo("rewards_redeem", "Redeem Rewards:\n\n1. 500 RWF Airtime - 100 pts\n2. 1000 RWF Airtime - 180 pts\n3. Eco T-Shirt - 500 pts\n4. Free Pickup - 200 pts\n\n0. Back");
        if (v === "4") goTo("rewards_leaderboard", SCREEN_TEXTS.rewards.replace("Rewards:", "Top 3:").replace("1. Check my points\n2. View badges\n3. Redeem rewards\n4. Top contributors\n\n0. Back", "1. Jean-Pierre M. - 2840\n2. Marie Claire U. - 2150\n3. Patrick K. - 1890\n\n0. Back"));
        break;
      }
      case "rewards_points":
      case "rewards_badges":
      case "rewards_redeem":
      case "rewards_leaderboard": {
        if (v === "0") goTo("rewards", SCREEN_TEXTS.rewards);
        break;
      }
      case "map":
      case "profile":
      case "help": {
        if (v === "0") goTo("menu", SCREEN_TEXTS.menu);
        break;
      }
    }
  };

  const reset = () => {
    setHistory([]);
    goTo("menu", SCREEN_TEXTS.menu);
    setInput("");
    setDialed("*123#");
    pendingWasteRef.current = null;
    appointmentSlotRef.current = "";
    setView("home");
  };

  const dial = (key: string) => setDialed((d) => d + key);
  const backspace = () => setDialed((d) => d.slice(0, -1));

  const isEnd = screen === "end";

  return (
    <Layout>
      <section className="container py-8 mx-auto flex flex-col items-center">
        <div className="text-center mb-6">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent text-accent-foreground text-xs font-semibold">
            <Smartphone className="h-3.5 w-3.5" /> Smartphone Simulator
          </span>
          <h1 className="font-display text-3xl font-bold mt-3">USSD on Any Phone <span className="text-gradient">*123#</span></h1>
          <p className="text-muted-foreground text-sm mt-1">Citizens can access Smart Waste via app or dial *123#.</p>
        </div>

        {/* iPhone Frame */}
        <div className="relative w-[360px] rounded-[3rem] border-[4px] border-gray-800 bg-gray-900 shadow-2xl overflow-hidden">
          {/* Notch */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-28 h-6 bg-gray-900 rounded-b-2xl z-10" />

          {/* Status Bar */}
          <div className="relative flex items-center justify-between px-6 pt-7 pb-1 text-[11px] text-white font-medium z-20">
            <div className="flex items-center gap-1"><Signal className="h-3.5 w-3.5" /> MTN</div>
            <div className="font-semibold">{timeStr || "12:00"}</div>
            <div className="flex items-center gap-1.5">
              <Wifi className="h-3.5 w-3.5" />
              <Battery className="h-3.5 w-3.5" />
            </div>
          </div>

          {/* Screen Content - Conditional Views */}
          <div className="relative h-[620px] bg-gradient-to-br from-blue-400 via-purple-400 to-pink-400">
            {/* Home Screen */}
            {view === "home" && (
              <div className="absolute inset-0 p-6 flex flex-col">
                {/* Time Widget */}
                <div className="mt-8 text-center">
                  <div className="text-white text-7xl font-light tracking-tight">{timeStr || "12:00"}</div>
                  <div className="text-white/80 text-sm mt-1 font-medium">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</div>
                </div>

                {/* App Grid */}
                <div className="flex-1 grid grid-cols-4 gap-4 mt-8 content-start">
                  {[
                    { name: "Smart Waste", icon: Recycle, color: "bg-emerald-500", onClick: () => setView("smartwaste") },
                    { name: "Voice Report", icon: Phone, color: "bg-amber-500", onClick: () => setView("voicecall") },
                    { name: "Phone", icon: Phone, color: "bg-green-500", onClick: () => setView("dialer") },
                    { name: "Messages", icon: MessageCircle, color: "bg-green-500", onClick: () => setView("messages") },
                    { name: "Calendar", icon: Calendar, color: "bg-white", textCol: "text-red-500", onClick: () => {} },
                    { name: "Camera", icon: Camera, color: "bg-gray-200", textCol: "text-gray-600", onClick: () => setView("photos") },
                    { name: "Photos", icon: ImageIcon, color: "bg-white", textCol: "text-blue-500", onClick: () => setView("photos") },
                    { name: "Maps", icon: MapPin, color: "bg-green-100", textCol: "text-green-600", onClick: () => {} },
                    { name: "Weather", icon: Cloud, color: "bg-blue-400", onClick: () => {} },
                    { name: "Clock", icon: Clock, color: "bg-black", onClick: () => {} },
                    { name: "Settings", icon: Settings, color: "bg-gray-300", textCol: "text-gray-600", onClick: () => {} },
                    { name: "Safari", icon: Compass, color: "bg-blue-500", onClick: () => {} },
                  ].map((app, i) => (
                    <button key={i} onClick={app.onClick} className="flex flex-col items-center gap-1">
                      <div className={`w-14 h-14 rounded-2xl ${app.color} ${app.textCol || "text-white"} flex items-center justify-center shadow-lg`}>
                        <app.icon className="w-7 h-7" />
                      </div>
                      <span className="text-white text-[10px] font-medium shadow-black drop-shadow-md">{app.name}</span>
                    </button>
                  ))}
                </div>

                {/* Dock */}
                <div className="mt-auto bg-white/20 backdrop-blur-md rounded-3xl p-4 grid grid-cols-5 gap-3">
                  {[
                    { icon: Phone, color: "bg-green-500", onClick: () => setView("dialer"), label: "Phone" },
                    { icon: MessageCircle, color: "bg-green-500", onClick: () => setView("messages"), label: "SMS" },
                    { icon: Phone, color: "bg-amber-500", onClick: () => { setDialed("*1234#"); setView("voicecall"); }, label: "Voice" },
                    { icon: Camera, color: "bg-gray-400", onClick: () => setView("photos"), label: "Photos" },
                    { icon: Music, color: "bg-red-500", onClick: () => {}, label: "Music" },
                  ].map((app, i) => (
                    <button key={i} onClick={app.onClick} className={`w-12 h-12 rounded-xl ${app.color} text-white flex items-center justify-center shadow-lg hover:scale-110 transition-transform`} title={app.label}>
                      <app.icon className="w-6 h-6" />
                    </button>
                  ))}
                </div>

                {/* Home Indicator */}
                <div className="mt-3 flex justify-center">
                  <div className="w-32 h-1 bg-white/60 rounded-full" />
                </div>
              </div>
            )}

            {/* Smart Waste App - Full System Menu */}
            {view === "smartwaste" && (
              <div className="absolute inset-0 bg-gray-900 flex flex-col">
                <div className="flex items-center p-4 border-b border-gray-800">
                  <button onClick={() => setView("home")} className="text-blue-400"><ChevronLeft className="w-6 h-6" /></button>
                  <div className="flex-1 text-center">
                    <div className="text-white font-semibold">Smart Waste</div>
                  </div>
                  <div className="w-6" />
                </div>

                <div className="flex-1 overflow-y-auto p-4">
                  {/* Quick Actions */}
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <button
                      onClick={() => window.location.href = "/report"}
                      className="bg-red-500 hover:bg-red-600 text-white p-4 rounded-2xl flex flex-col items-center gap-2 transition-colors"
                    >
                      <Trash2 className="w-8 h-8" />
                      <span className="text-sm font-semibold">Report Waste</span>
                    </button>
                    <button
                      onClick={() => window.location.href = "/schedule"}
                      className="bg-blue-500 hover:bg-blue-600 text-white p-4 rounded-2xl flex flex-col items-center gap-2 transition-colors"
                    >
                      <Calendar className="w-8 h-8" />
                      <span className="text-sm font-semibold">Schedule</span>
                    </button>
                  </div>

                  {/* Main Menu */}
                  <div className="bg-gray-800 rounded-2xl p-4 mb-4">
                    <h3 className="text-gray-400 text-xs uppercase tracking-wider mb-3">Main Services</h3>
                    <div className="space-y-2">
                      {[
                        { name: "Dashboard", icon: LayoutDashboard, color: "bg-emerald-500", path: "/dashboard" },
                        { name: "My Requests", icon: FileText, color: "bg-blue-500", path: "/dashboard" },
                        { name: "Community", icon: Users, color: "bg-purple-500", path: "/community" },
                        { name: "Rewards", icon: Gift, color: "bg-amber-500", path: "/rewards" },
                      ].map((item) => (
                        <button
                          key={item.name}
                          onClick={() => window.location.href = item.path}
                          className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-gray-700 transition-colors"
                        >
                          <div className={`w-10 h-10 ${item.color} rounded-lg flex items-center justify-center`}>
                            <item.icon className="w-5 h-5 text-white" />
                          </div>
                          <span className="text-white font-medium">{item.name}</span>
                          <ChevronRight className="w-5 h-5 text-gray-500 ml-auto" />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* USSD Quick Access */}
                  <div className="bg-gray-800 rounded-2xl p-4 mb-4">
                    <h3 className="text-gray-400 text-xs uppercase tracking-wider mb-3">USSD Services</h3>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => {
                          setDialed("*123#");
                          setView("ussd");
                          setHistory([]);
                          setScreen("menu");
                          setScreenText(SCREEN_TEXTS.menu);
                          setInput("");
                        }}
                        className="bg-green-600 hover:bg-green-500 text-white p-3 rounded-xl text-center transition-colors"
                      >
                        <div className="text-lg font-bold">*123#</div>
                        <div className="text-xs opacity-80">Full Menu</div>
                      </button>
                      <button
                        onClick={() => {
                          setDialed("*1234#");
                          setView("voicecall");
                        }}
                        className="bg-amber-500 hover:bg-amber-400 text-white p-3 rounded-xl text-center transition-colors"
                      >
                        <div className="text-lg font-bold">*1234#</div>
                        <div className="text-xs opacity-80">Voice Call</div>
                      </button>
                    </div>
                  </div>

                  {/* Account */}
                  <div className="bg-gray-800 rounded-2xl p-4">
                    <h3 className="text-gray-400 text-xs uppercase tracking-wider mb-3">Account</h3>
                    <div className="space-y-2">
                      <button
                        onClick={() => window.location.href = "/login"}
                        className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-gray-700 transition-colors"
                      >
                        <div className="w-10 h-10 bg-gray-600 rounded-lg flex items-center justify-center">
                          <User className="w-5 h-5 text-white" />
                        </div>
                        <span className="text-white font-medium">Login / Profile</span>
                        <ChevronRight className="w-5 h-5 text-gray-500 ml-auto" />
                      </button>
                      <button
                        onClick={() => window.location.href = "/admin"}
                        className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-gray-700 transition-colors"
                      >
                        <div className="w-10 h-10 bg-amber-600 rounded-lg flex items-center justify-center">
                          <ShieldCheck className="w-5 h-5 text-white" />
                        </div>
                        <span className="text-white font-medium">Admin Dashboard</span>
                        <ChevronRight className="w-5 h-5 text-gray-500 ml-auto" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-4 flex justify-center">
                  <div className="w-32 h-1 bg-white/30 rounded-full" />
                </div>
              </div>
            )}

            {/* Generic Dialer */}
            {view === "dialer" && (
              <div className="absolute inset-0 bg-gray-900 flex flex-col">
                <div className="flex items-center p-4">
                  <button onClick={() => setView("home")} className="text-blue-400"><ChevronLeft className="w-6 h-6" /></button>
                  <div className="flex-1 text-center">
                    <div className="text-white font-semibold">Phone</div>
                  </div>
                  <div className="w-6" />
                </div>

                <div className="flex-1 flex flex-col items-center justify-center p-6">
                  <div className="bg-gray-800 rounded-2xl p-4 w-full mb-6">
                    <div className="text-white text-3xl font-mono text-center tracking-widest">{dialed}</div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 w-full">
                    {["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].map((key) => (
                      <button key={key} onClick={() => dial(key)} className="bg-gray-800 hover:bg-gray-700 text-white text-2xl font-medium py-4 rounded-xl transition-colors">
                        {key}
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-3 w-full mt-4">
                    <button onClick={backspace} className="flex-1 bg-gray-700 hover:bg-gray-600 text-white py-3 rounded-xl transition-colors">
                      <X className="w-5 h-5 mx-auto" />
                    </button>
                    <button 
                      onClick={() => {
                        if (dialed === "*123#") {
                          setView("ussd");
                          setHistory([]);
                          setScreen("menu");
                          setScreenText(SCREEN_TEXTS.menu);
                          setInput("");
                        } else if (dialed === "*1234#") {
                          setView("voicecall");
                        } else {
                          // For any other number, just reset to default
                          setDialed("*123#");
                        }
                      }}
                      className="flex-[2] bg-green-600 hover:bg-green-500 active:bg-green-400 text-white py-3 rounded-xl font-semibold transition-all active:scale-95"
                    >
                      Call
                    </button>
                  </div>
                  <p className="text-gray-500 text-xs mt-3 text-center">Try *123# for USSD menu</p>
                </div>

                <div className="p-4 flex justify-center">
                  <div className="w-32 h-1 bg-white/30 rounded-full" />
                </div>
              </div>
            )}

            {/* Voice Call Interface */}
            {view === "voicecall" && (
              <div className="absolute inset-0 bg-gray-900 flex flex-col">
                <div className="flex items-center p-4">
                  <button onClick={() => setView("home")} className="text-blue-400"><ChevronLeft className="w-6 h-6" /></button>
                  <div className="flex-1 text-center">
                    <div className="text-white font-semibold">Voice Report</div>
                  </div>
                  <div className="w-6" />
                </div>

                <div className="flex-1 flex flex-col items-center justify-center p-6">
                  <div className="text-center mb-8">
                    <div className="w-24 h-24 bg-amber-500 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
                      <Phone className="w-12 h-12 text-white" />
                    </div>
                    <h2 className="text-white text-xl font-bold">Call *1234#</h2>
                    <p className="text-gray-400 text-sm mt-2">Voice reporting for everyone</p>
                  </div>

                  {/* Voice Menu Simulation */}
                  <div className="w-full bg-gray-800 border border-gray-700 rounded-xl mb-6">
                    <div className="p-4 text-center">
                      <p className="text-green-400 text-sm font-medium mb-2">📞 Voice Menu Active</p>
                      <p className="text-white text-sm">
                        "Press 1 to report waste...<br/>
                        Press 2 for waste type...<br/>
                        Press 3 to speak to agent..."
                      </p>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="grid grid-cols-2 gap-3 w-full mb-4">
                    <button 
                      className="bg-emerald-600 hover:bg-emerald-500 text-white py-3 rounded-xl font-medium transition-colors"
                      onClick={() => {
                        setVoiceStep("location");
                        setVoiceTranscript("");
                      }}
                    >
                      🎤 Voice Report
                    </button>
                    <button 
                      className="bg-blue-600 hover:bg-blue-500 text-white py-3 rounded-xl font-medium transition-colors"
                      onClick={() => {
                        setVoiceStep("intro");
                        setVoiceTranscript("Location: Kimironko, Gasabo. Waste: Plastic bags near market.");
                      }}
                    >
                      📝 Demo Input
                    </button>
                  </div>

                  {/* Connect to Full System */}
                  <button 
                    className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white py-4 rounded-xl font-semibold transition-all shadow-lg mb-4"
                    onClick={() => {
                      setView("ussd");
                      setHistory([]);
                      setScreen("menu");
                      setScreenText(SCREEN_TEXTS.menu);
                      setInput("");
                    }}
                  >
                    📱 Open Full USSD Menu
                  </button>

                  <button 
                    className="w-full bg-gray-700 hover:bg-gray-600 text-white py-3 rounded-xl font-medium transition-colors"
                    onClick={() => setView("home")}
                  >
                    ✕ End Call
                  </button>

                  {/* Simulated Voice Input Display */}
                  {voiceTranscript && (
                    <div className="mt-6 w-full">
                      <div className="bg-amber-900/30 border border-amber-500/30 rounded-xl p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-2 h-2 bg-amber-500 rounded-full animate-pulse" />
                          <span className="text-amber-400 text-xs font-medium">Voice Detected</span>
                        </div>
                        <p className="text-white text-sm italic">"{voiceTranscript}"</p>
                        <div className="mt-3 flex gap-2">
                          <span className="text-xs px-2 py-0.5 rounded-full border border-amber-500/30 text-amber-300">📍 Kimironko</span>
                          <span className="text-xs px-2 py-0.5 rounded-full border border-amber-500/30 text-amber-300">🗑️ Plastic</span>
                        </div>
                        <Button 
                          size="sm" 
                          className="w-full mt-3 bg-amber-600 hover:bg-amber-500"
                          onClick={() => {
                            addVoiceReport({
                              phone: userPhoneNumber || user?.phone || "N/A",
                              fullName: userName || user?.fullName || "Anonymous",
                              audioUrl: "voice-report-" + Date.now(),
                            });
                            toast.success("Voice report submitted! +15 points earned");
                            setVoiceTranscript("");
                            setView("home");
                          }}
                        >
                          Submit Voice Report
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-4 flex justify-center">
                  <div className="w-32 h-1 bg-white/30 rounded-full" />
                </div>
              </div>
            )}

            {/* Messages Interface */}
            {view === "messages" && (
              <div className="absolute inset-0 bg-gray-900 flex flex-col">
                <div className="flex items-center p-4 border-b border-gray-800">
                  <button onClick={() => setView("home")} className="text-blue-400"><ChevronLeft className="w-6 h-6" /></button>
                  <div className="flex-1 text-center">
                    <div className="text-white font-semibold">New Message</div>
                  </div>
                  <div className="w-6" />
                </div>

                <div className="flex-1 p-4 flex flex-col">
                  {/* Recipient */}
                  <div className="mb-4">
                    <label className="text-gray-400 text-xs mb-1 block">To</label>
                    <input
                      type="text"
                      value={messageRecipient}
                      onChange={(e) => setMessageRecipient(e.target.value)}
                      className="w-full bg-gray-800 text-white rounded-lg px-3 py-2 text-sm border border-gray-700 focus:border-green-500 outline-none"
                      placeholder="Phone number or *123#"
                    />
                  </div>

                  {/* Message Text */}
                  <div className="flex-1 mb-4">
                    <label className="text-gray-400 text-xs mb-1 block">Message</label>
                    <textarea
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      className="w-full h-32 bg-gray-800 text-white rounded-lg px-3 py-2 text-sm border border-gray-700 focus:border-green-500 outline-none resize-none"
                      placeholder="Type your waste report message... Example: Plastic waste at Kimironko market, Gasabo district. Needs urgent pickup."
                    />
                  </div>

                  {/* Quick Templates */}
                  <div className="mb-4">
                    <label className="text-gray-400 text-xs mb-2 block">Quick Templates</label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        "Report waste pickup",
                        "Emergency cleanup",
                        "Schedule regular",
                        "Check status"
                      ].map((template) => (
                        <button
                          key={template}
                          onClick={() => setMessageText(template + " - ")}
                          className="bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs px-3 py-1.5 rounded-full border border-gray-700 transition-colors"
                        >
                          {template}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-3">
                    <button
                      onClick={() => {
                        setMessageText("");
                        setView("home");
                      }}
                      className="flex-1 bg-gray-700 hover:bg-gray-600 text-white py-3 rounded-xl font-medium transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => {
                        if (messageText.trim()) {
                          // Simulate sending SMS to USSD system
                          if (messageRecipient === "*123#" || messageRecipient.includes("123")) {
                            setView("ussd");
                            setHistory([`> SMS: ${messageText.slice(0, 30)}...`]);
                            setScreen("menu");
                            setScreenText(`SMS Report Received!\n\n\"${messageText.slice(0, 40)}...\"\n\nReply:\n1. Submit as waste report\n2. Book pickup\n3. Emergency\n0. Back`);
                            setInput("");
                          } else {
                            alert(`Message sent to ${messageRecipient}!`);
                            setMessageText("");
                          }
                        }
                      }}
                      disabled={!messageText.trim()}
                      className="flex-[2] bg-green-600 hover:bg-green-500 disabled:bg-gray-700 disabled:text-gray-500 text-white py-3 rounded-xl font-semibold transition-colors"
                    >
                      Send SMS
                    </button>
                  </div>
                </div>

                <div className="p-4 flex justify-center">
                  <div className="w-32 h-1 bg-white/30 rounded-full" />
                </div>
              </div>
            )}

            {/* Photos Interface */}
            {view === "photos" && (
              <div className="absolute inset-0 bg-black flex flex-col">
                <div className="flex items-center p-4">
                  <button onClick={() => setView("home")} className="text-white"><ChevronLeft className="w-6 h-6" /></button>
                  <div className="flex-1 text-center">
                    <div className="text-white font-semibold">Waste Photo Report</div>
                  </div>
                  <div className="w-6" />
                </div>

                <div className="flex-1 p-4 flex flex-col">
                  {/* Photo Preview Area */}
                  <div className="flex-1 bg-gray-900 rounded-2xl mb-4 overflow-hidden relative">
                    {photoPreview ? (
                      <div className="absolute inset-0">
                        <img
                          src={photoPreview}
                          alt="Waste preview"
                          className="w-full h-full object-cover"
                        />
                        <button
                          onClick={() => setPhotoPreview(null)}
                          className="absolute top-2 right-2 bg-red-500 hover:bg-red-600 text-white p-2 rounded-full shadow-lg"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <div className="w-20 h-20 bg-gray-800 rounded-full flex items-center justify-center mb-3">
                          <Camera className="w-10 h-10 text-gray-400" />
                        </div>
                        <p className="text-gray-400 text-sm">Take or upload waste photo</p>
                      </div>
                    )}
                  </div>

                  {/* Photo Actions */}
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <button
                      onClick={() => {
                        // Simulate camera capture
                        setPhotoPreview("https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?w=400&h=300&fit=crop");
                      }}
                      className="bg-gray-800 hover:bg-gray-700 text-white py-3 rounded-xl font-medium transition-colors flex items-center justify-center gap-2"
                    >
                      <Camera className="w-5 h-5" /> Camera
                    </button>
                    <button
                      onClick={() => {
                        // Simulate gallery selection - different waste images
                        const wasteImages = [
                          "https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?w=400&h=300&fit=crop",
                          "https://images.unsplash.com/photo-1622556472330-729ce86a9b90?w=400&h=300&fit=crop",
                          "https://images.unsplash.com/photo-1605600659873-d808a13e4d2a?w=400&h=300&fit=crop"
                        ];
                        setPhotoPreview(wasteImages[Math.floor(Math.random() * wasteImages.length)]);
                      }}
                      className="bg-gray-800 hover:bg-gray-700 text-white py-3 rounded-xl font-medium transition-colors flex items-center justify-center gap-2"
                    >
                      <ImageIcon className="w-5 h-5" /> Gallery
                    </button>
                  </div>

                  {/* Description */}
                  <div className="mb-4">
                    <label className="text-gray-400 text-xs mb-1 block">Description</label>
                    <textarea
                      value={photoDescription}
                      onChange={(e) => setPhotoDescription(e.target.value)}
                      className="w-full h-20 bg-gray-900 text-white rounded-lg px-3 py-2 text-sm border border-gray-800 focus:border-green-500 outline-none resize-none"
                      placeholder="Describe the waste location and type..."
                    />
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-3">
                    <button
                      onClick={() => {
                        setPhotoPreview(null);
                        setPhotoDescription("");
                        setView("home");
                      }}
                      className="flex-1 bg-gray-800 hover:bg-gray-700 text-white py-3 rounded-xl font-medium transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => {
                        if (photoPreview) {
                          // Submit photo report to USSD system
                          setView("ussd");
                          setHistory(["> Photo report submitted"]);
                          setScreen("menu");
                          setScreenText(`Photo Report Received! 📸\n\n${photoDescription ? `"${photoDescription.slice(0, 30)}..."` : "Waste location documented"}\n\nReply:\n1. Confirm & submit report\n2. Add more details\n3. Schedule pickup\n0. Back`);
                          setInput("");
                          setPhotoPreview(null);
                          setPhotoDescription("");
                        }
                      }}
                      disabled={!photoPreview}
                      className="flex-[2] bg-green-600 hover:bg-green-500 disabled:bg-gray-800 disabled:text-gray-600 text-white py-3 rounded-xl font-semibold transition-colors"
                    >
                      Submit Report
                    </button>
                  </div>
                </div>

                <div className="p-4 flex justify-center">
                  <div className="w-32 h-1 bg-white/30 rounded-full" />
                </div>
              </div>
            )}

            {/* USSD Interface */}
            {view === "ussd" && (
              <div className="absolute inset-0 bg-green-900 flex flex-col">
                <div className="flex items-center p-3">
                  <button onClick={() => setView("home")} className="text-green-300"><ChevronLeft className="w-5 h-5" /></button>
                  <div className="flex-1 text-center">
                    <div className="text-green-100 text-xs font-semibold">USSD *123#</div>
                  </div>
                  <div className="w-5" />
                </div>

                <div
                  ref={contentRef}
                  className="flex-1 text-green-100 font-mono text-[13px] leading-relaxed whitespace-pre-line overflow-y-auto px-4 py-2"
                >
                  {history.map((h, i) => (
                    <div key={i} className="text-green-300/50 text-[11px] mb-0.5">{h}</div>
                  ))}
                  <div className="mt-1">{screenText}</div>
                </div>

                <div className="p-3 flex gap-2">
                  {isEnd ? (
                    <button onClick={reset} className="w-full bg-green-700 hover:bg-green-600 text-green-50 text-xs font-bold py-2 rounded-lg">
                      Restart Session
                    </button>
                  ) : (
                    <>
                      <input
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Reply..."
                        className="flex-1 bg-green-800 border-green-700 text-green-100 placeholder:text-green-500/50 rounded-lg px-3 py-2 text-sm"
                        onKeyDown={(e) => e.key === "Enter" && send()}
                      />
                      <button onClick={send} className="bg-green-700 hover:bg-green-600 text-green-50 text-xs font-bold px-4 py-2 rounded-lg">
                        Send
                      </button>
                    </>
                  )}
                </div>

                <div className="p-2 flex justify-center">
                  <div className="w-20 h-1 bg-green-600/50 rounded-full" />
                </div>
              </div>
            )}
          </div>
        </div>

        <p className="text-xs text-muted-foreground text-center mt-6 max-w-sm">
          Tap the Smart Waste app on the home screen to dial *123# and access waste management services.
        </p>
      </section>
    </Layout>
  );
};

export default Ussd;
