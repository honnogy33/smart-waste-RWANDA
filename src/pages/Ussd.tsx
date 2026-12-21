import { useState, useRef, useEffect } from "react";
import { Layout } from "@/components/Layout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Smartphone, Phone, Signal, Battery, Wifi, MessageCircle, Calendar,
  Camera, Image as ImageIcon, Settings, MapPin, Cloud, Clock,
  Compass, Recycle, ChevronLeft, Leaf, Trash2, X, Mic,
  AlertTriangle, LayoutDashboard, FileText, Users, Gift, ShieldCheck,
  ChevronRight, User, Square, CheckCircle, RefreshCw, Sun,
  ExternalLink, Navigation, Volume2, Vibrate,
} from "lucide-react";
import { toast } from "sonner";
import { RWANDA_LOCATIONS, useAppStore } from "@/store/useAppStore";
import type { WasteType } from "@/store/useAppStore";
import { calculateEarnedBadges, getCurrentTier, REWARDS } from "@/lib/gamificationEngine";
import { registerLocalCitizen, signInLocalAdmin, signInLocalCitizen } from "@/lib/localAdminAuth";

const WASTE_MAP: Record<string, WasteType> = {
  "1": "Plastic", "2": "Organic", "3": "Mixed", "4": "E-Waste", "5": "Paper", "6": "Glass",
};

const weatherDescription = (code: number) => {
  if (code === 0) return "Clear sky";
  if (code <= 3) return "Partly cloudy";
  if (code <= 48) return "Foggy";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Rain showers";
  if (code <= 86) return "Snow showers";
  return "Thunderstorms";
};

const formatKigaliTime = (date: Date) => new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Kigali",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
}).format(date);

const nextUmugandaDates = (from = new Date()) => {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const dates: Date[] = [];
  for (let monthOffset = 0; monthOffset < 6 && dates.length < 3; monthOffset += 1) {
    const date = new Date(today.getFullYear(), today.getMonth() + monthOffset + 1, 0);
    while (date.getDay() !== 6) date.setDate(date.getDate() - 1);
    if (date >= today) dates.push(date);
  }
  return dates;
};

const formatUmugandaDate = (date: Date) => date.toLocaleDateString("en-GB", {
  timeZone: "Africa/Kigali",
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

const SCREEN_TEXTS: Record<string, string> = {
  menu: "Smart Waste *123#\n\n1. Report waste\n2. Check status\n3. Book appointment\n4. Community/Umuganda\n5. View rewards/points\n6. Cleanliness map\n7. My profile\n8. Emergency\n9. Help\n0. Exit",
  signInRequired: "Please sign in on the website first.\n\nThe simulator uses your verified account and saved address.\n\n1. Open sign in\n0. Back",
  language: "Choose language:\n\n1. English\n2. Kinyarwanda\n\n0. Back",
  phoneEntry: "Enter your phone number:\n\n(Example: 0781234567)\n\n0. Back",
  report: "Choose waste type:\n1. Plastic\n2. Organic\n3. Mixed\n4. E-Waste\n5. Paper\n6. Glass\n0. Back",
  status: "Choose a report number from your recent requests:\n\n0. Back",
  appointment: "Book pickup:\n1. Morning (8-12)\n2. Afternoon (13-17)\n3. Anytime\n\n0. Back",
  community: "Community:\n1. Next Umuganda date\n2. Upcoming monthly dates\n3. Open community on phone\n4. What is Umuganda?\n\n0. Back",
  rewards: "Rewards:\n1. My points and tier\n2. My earned badges\n3. Browse available rewards\n4. Community page\n\n0. Back",
  map: "Map:\n1. View report locations\n2. Explore Kigali\n\n0. Back",
  profile: "Profile:\n1. Open my phone profile\n\n0. Back",
  emergency: "⚠ EMERGENCY REPORT\n\n1. Hazardous spill\n2. Blocked drainage\n3. Medical waste\n4. Overflowing dumpster\n0. Back",
  help: "Help:\n1. How to report\n2. My pickup schedule\n3. Call support\n4. About Umuganda\n\n0. Back",
  end: "Thank you for using\nSmart Waste Rwanda.\n\nDial *123# to start over.",
  voiceRecording: "Voice Report\n\nPress and hold\nthe MIC button\nto record your\nwaste report.\n\n0. Back",
};

const ADMIN_USSD_MENU = "Smart Waste Admin\n\n1. Summary\n2. Review pending reports\n3. Open admin phone dashboard\n0. Exit";

type PhoneView = "home" | "smartwaste" | "adminDashboard" | "citizenDashboard" | "phoneReports" | "phoneReportDetail" | "phoneProfile" | "phoneCommunity" | "phoneRewards" | "phoneCalendar" | "phoneMaps" | "phoneWeather" | "phoneClock" | "phoneSettings" | "phoneBrowser" | "dialer" | "ussd" | "voicecall" | "messages" | "photos";

type SpeechRecognitionEventLike = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
};
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

const Ussd = () => {
  const { user, role, requests, citizenCount, ussdReportCount, addUssdRequest, bookCitizenAppointment, updateRequest, loadRequests, loadAdminStats, logout, setLocalSession } = useAppStore();
  const [view, setView] = useState<PhoneView>("home");
  const [history, setHistory] = useState<string[]>([]);
  const [screen, setScreen] = useState<string>("menu");
  const [screenText, setScreenText] = useState<string>(SCREEN_TEXTS.menu);
  const [input, setInput] = useState("");
  const [dialed, setDialed] = useState("*123#");
  const [timeStr, setTimeStr] = useState("");
  const [voiceWasteType, setVoiceWasteType] = useState<WasteType | "">("");
  const [isListening, setIsListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  // Messages and Photos state
  const [messageText, setMessageText] = useState("");
  const [messageRecipient, setMessageRecipient] = useState("*123#");
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoDescription, setPhotoDescription] = useState("");
  const [photoWasteType, setPhotoWasteType] = useState<WasteType>("Mixed");
  const [photoSubmitting, setPhotoSubmitting] = useState(false);
  const [weather, setWeather] = useState<{ temperature: number; feelsLike: number; high: number; low: number; rain: number; wind: number; code: number } | null>(null);
  const [weatherStatus, setWeatherStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [weatherRefresh, setWeatherRefresh] = useState(0);
  const [browserAddress, setBrowserAddress] = useState(window.location.origin);
  const [phoneSettings, setPhoneSettings] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("smart-waste.phone-settings") || "{}");
      return { vibration: typeof stored.vibration === "boolean" ? stored.vibration : true };
    } catch {
      return { vibration: true };
    }
  });
  // Language and user info state for USSD
  const [selectedLanguage, setSelectedLanguage] = useState<"en" | "rw">("en");
  const [pendingReportDescription, setPendingReportDescription] = useState("");
  const [phoneAuthMode, setPhoneAuthMode] = useState<"signin" | "register">("signin");
  const [phoneIdentifier, setPhoneIdentifier] = useState("");
  const [phonePassword, setPhonePassword] = useState("");
  const [phoneAuthLoading, setPhoneAuthLoading] = useState(false);
  const [phoneRegistration, setPhoneRegistration] = useState({ fullName: "", nationalId: "", phone: "", email: "", password: "", province: "", district: "", sector: "", cell: "", village: "", houseNumber: "" });
  const [selectedPhoneReportId, setSelectedPhoneReportId] = useState<string | null>(null);
  const [phoneReportReturnView, setPhoneReportReturnView] = useState<PhoneView>("phoneReports");
  const [appointmentRequestId, setAppointmentRequestId] = useState<string | null>(null);
  const pendingWasteRef = useRef<WasteType | null>(null);
  const pendingEmergencyRef = useRef<string | null>(null);
  const appointmentSlotRef = useRef<string>("");
  const contentRef = useRef<HTMLDivElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const photoGalleryInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setTimeStr(formatKigaliTime(now));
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

  useEffect(() => {
    localStorage.setItem("smart-waste.phone-settings", JSON.stringify(phoneSettings));
  }, [phoneSettings]);

  useEffect(() => {
    if (view !== "phoneWeather") return;
    const controller = new AbortController();
    setWeatherStatus("loading");
    fetch("https://api.open-meteo.com/v1/forecast?latitude=-1.9441&longitude=30.0619&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Africa%2FKigali", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Weather service unavailable");
        return response.json();
      })
      .then((data) => setWeather({
        temperature: data.current.temperature_2m,
        feelsLike: data.current.apparent_temperature,
        high: data.daily.temperature_2m_max[0],
        low: data.daily.temperature_2m_min[0],
        rain: data.daily.precipitation_probability_max[0],
        wind: data.current.wind_speed_10m,
        code: data.current.weather_code,
      }))
      .then(() => setWeatherStatus("ready"))
      .catch((error) => {
        if (error.name !== "AbortError") setWeatherStatus("error");
      });
    return () => controller.abort();
  }, [view, weatherRefresh]);

  useEffect(() => () => {
    if (photoPreview?.startsWith("blob:")) URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  const goTo = (name: string, text: string) => {
    if (name === "menu" && role === "admin") {
      setScreen("admin_menu");
      setScreenText(ADMIN_USSD_MENU);
      return;
    }
    setScreen(name);
    setScreenText(text);
  };

  const openUssdScreen = (name: string, text: string) => {
    if (name === "signInRequired") {
      setView("smartwaste");
      return;
    }
    setView("ussd");
    setHistory([]);
    setInput("");
    goTo(name, text);
  };

  const selectedPhoneReport = requests.find((request) => request.id === selectedPhoneReportId);
  const phoneDistricts = phoneRegistration.province ? Object.keys(RWANDA_LOCATIONS[phoneRegistration.province] ?? {}) : [];
  const phoneSectors = phoneRegistration.district ? RWANDA_LOCATIONS[phoneRegistration.province]?.[phoneRegistration.district] ?? [] : [];

  const updatePhoneRegistration = (field: string, value: string) => setPhoneRegistration((current) => ({
    ...current,
    [field]: value,
    ...(field === "province" ? { district: "", sector: "" } : field === "district" ? { sector: "" } : {}),
  }));

  const signInFromPhone = async () => {
    if (!phoneIdentifier.trim() || !phonePassword) return toast.error("Enter your account and password.");
    setPhoneAuthLoading(true);
    try {
      const account = phoneIdentifier.trim().toLowerCase() === "smartwaste2026"
        ? await signInLocalAdmin(phoneIdentifier.trim(), phonePassword)
        : await signInLocalCitizen(phoneIdentifier.trim(), phonePassword);
      setLocalSession(account);
      if (account.role === "admin") setView("adminDashboard");
      else setView("citizenDashboard");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not sign in.");
    } finally {
      setPhoneAuthLoading(false);
    }
  };

  const registerFromPhone = async () => {
    if (![phoneRegistration.fullName, phoneRegistration.nationalId, phoneRegistration.phone, phoneRegistration.password, phoneRegistration.province, phoneRegistration.district, phoneRegistration.sector].every(Boolean)) {
      return toast.error("Complete the required registration and address fields.");
    }
    setPhoneAuthLoading(true);
    try {
      const account = await registerLocalCitizen(phoneRegistration);
      setLocalSession(account);
      setView("citizenDashboard");
      toast.success("Citizen account created.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create your account.");
    } finally {
      setPhoneAuthLoading(false);
    }
  };

  const startVoiceInput = () => {
    const browserWindow = window as Window & { SpeechRecognition?: SpeechRecognitionConstructor; webkitSpeechRecognition?: SpeechRecognitionConstructor };
    const Recognition = browserWindow.SpeechRecognition || browserWindow.webkitSpeechRecognition;
    if (!Recognition) {
      toast.error("Speech input is not supported here. Enter a short description instead.");
      return;
    }
    const recognition = new Recognition();
    recognition.lang = "en-RW";
    recognition.interimResults = false;
    recognition.onresult = (event) => setVoiceTranscript(event.results[0][0].transcript);
    recognition.onerror = () => toast.error("Could not capture speech. Try again or type your report.");
    recognition.start();
    setIsListening(true);
    recognition.onend = () => setIsListening(false);
  };

  const submitPhoneReport = async (description: string, wasteType: WasteType) => {
    if (!user || role !== "citizen") {
      toast.error("Sign in as a citizen to submit a report from this phone.");
      setView("smartwaste");
      return false;
    }
    const report = await addUssdRequest({
      userId: user.id,
      fullName: user.fullName,
      phone: user.phone,
      province: user.province,
      district: user.district,
      sector: user.sector,
      cell: user.cell,
      village: user.village,
      houseNumber: user.houseNumber,
      wasteTypes: [wasteType],
      description,
    });
    if (!report) {
      toast.error("The report was not saved. Check your connection and try again.");
      return false;
    }
    toast.success(`Report ${report.id.slice(0, 8)} saved.`);
    return true;
  };

  const selectPhoto = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Choose an image smaller than 10 MB.");
      return;
    }
    setPhotoPreview((current) => {
      if (current?.startsWith("blob:")) URL.revokeObjectURL(current);
      return URL.createObjectURL(file);
    });
  };

  const submitPhotoReport = async () => {
    if (!photoPreview) return;
    setPhotoSubmitting(true);
    try {
      const saved = await submitPhoneReport(["Photo report", photoDescription.trim()].filter(Boolean).join(": "), photoWasteType);
      if (!saved) return;
      setPhotoPreview((current) => {
        if (current?.startsWith("blob:")) URL.revokeObjectURL(current);
        return null;
      });
      setPhotoDescription("");
      setView("citizenDashboard");
    } finally {
      setPhotoSubmitting(false);
    }
  };

  const openPhoneBrowser = (destination = browserAddress) => {
    try {
      const url = new URL(destination, window.location.origin);
      if (!(["http:", "https:"].includes(url.protocol))) throw new Error("Unsupported address");
      window.open(url.href, "_blank", "noopener,noreferrer");
    } catch {
      toast.error("Enter a valid web address.");
    }
  };

  const sendPhoneMessage = () => {
    if (messageRecipient.trim() === "*123#") {
      setDialed("*123#");
      setView("dialer");
      toast("Dial *123# to open the Smart Waste menu.");
      return;
    }
    const recipient = messageRecipient.replace(/[\s()-]/g, "");
    if (!/^\+?[0-9]{9,15}$/.test(recipient)) {
      toast.error("Enter a valid phone number or use *123# for waste services.");
      return;
    }
    window.location.href = `sms:${recipient}?body=${encodeURIComponent(messageText.trim())}`;
  };

  const pushHistory = (text: string) => setHistory((h) => [...h, text]);

  const send = async () => {
    const v = input.trim();
    if (!v) return;
    setInput("");
    pushHistory(`> ${v}`);

    switch (screen) {
      case "admin_menu": {
        if (v === "1") {
          const pending = requests.filter((report) => report.status === "Pending").length;
          const scheduled = requests.filter((report) => report.status === "Scheduled").length;
          const completed = requests.filter((report) => report.status === "Completed").length;
          goTo("admin_summary", `Admin summary\nCitizens: ${citizenCount}\nReports: ${requests.length}\nPending: ${pending}\nScheduled: ${scheduled}\nCompleted: ${completed}\n\n0. Back`);
        } else if (v === "2") {
          const pending = requests.filter((report) => report.status === "Pending").slice(0, 5);
          if (!pending.length) goTo("admin_summary", "No pending reports.\n\n0. Back");
          else goTo("admin_pending", `Pending reports:\n${pending.map((report, index) => `${index + 1}. ${report.wasteTypes.join(", ")} ${report.id.slice(0, 6)}`).join("\n")}\n\nChoose a number, or 0. Back`);
        } else if (v === "3") {
          setView("adminDashboard");
        } else if (v === "0") {
          goTo("end", SCREEN_TEXTS.end);
        }
        break;
      }
      case "admin_pending": {
        if (v === "0") { goTo("menu", ADMIN_USSD_MENU); break; }
        const pending = requests.filter((report) => report.status === "Pending").slice(0, 5);
        const report = pending[Number(v) - 1];
        if (report) {
          setSelectedPhoneReportId(report.id);
          goTo("admin_action", `${report.wasteTypes.join(", ")} · ${report.id.slice(0, 8)}\n${[report.sector, report.district].filter(Boolean).join(", ")}\n\n1. Accept / schedule\n2. Mark completed\n3. Reject\n0. Back`);
        }
        break;
      }
      case "admin_action": {
        if (v === "0") { goTo("admin_pending", "Choose a pending report, or 0. Back"); break; }
        const nextStatus = ({ "1": "Scheduled", "2": "Completed", "3": "Rejected" } as const)[v];
        if (!nextStatus || !selectedPhoneReportId) break;
        const saved = await updateRequest(selectedPhoneReportId, {
          status: nextStatus,
          ...(nextStatus !== "Completed" ? { responseNotes: `Updated by administrator via phone: ${nextStatus}.` } : {}),
        });
        if (!saved) {
          toast.error("Could not update the report. Check your connection and try again.");
          break;
        }
        goTo("admin_summary", `Report updated\nStatus: ${nextStatus}\nReference: ${selectedPhoneReportId.slice(0, 8)}\n\n0. Back to admin menu`);
        break;
      }
      case "admin_summary": {
        if (v === "0") goTo("menu", ADMIN_USSD_MENU);
        break;
      }
      case "menu": {
        if (v === "1") {
          if (role !== "citizen") { setView("smartwaste"); break; }
          else goTo("language", SCREEN_TEXTS.language);
        }
        else if (v === "2") {
          if (role !== "citizen") { setView("smartwaste"); break; }
          const statusText = requests.length === 0
            ? "No requests yet.\n\n0. Back"
            : requests.slice(0, 5).map((r, i) => `${i + 1}. ${r.id.slice(0, 8)} • ${r.status}`).join("\n") + "\n\nChoose a report number for details, or 0. Back";
          goTo("status", statusText);
        }
        else if (v === "3") {
          if (role !== "citizen") { setView("smartwaste"); break; }
          else if (!requests.length) goTo("report", "Submit a waste report before booking a pickup.\n\nChoose waste type:\n1. Plastic\n2. Organic\n3. Mixed\n4. E-Waste\n5. Paper\n6. Glass\n0. Back");
          else {
            setAppointmentRequestId(requests[0].id);
            goTo("book_date", "Book pickup for your latest report:\n\n1. Tomorrow Morning\n2. Tomorrow Afternoon\n3. Day after tomorrow Morning\n4. Day after tomorrow Afternoon\n0. Back");
          }
        }
        else if (v === "4") goTo("community", SCREEN_TEXTS.community);
        else if (v === "5") goTo("rewards", SCREEN_TEXTS.rewards);
        else if (v === "6") goTo("map", SCREEN_TEXTS.map);
        else if (v === "7") goTo("profile", SCREEN_TEXTS.profile);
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
          goTo("report_description", `You selected: ${t}\n\nDescribe the waste and exact location, or press 1 to skip.\n\n0. Back`);
        }
        break;
      }
      case "report_description": {
        if (v === "0") { goTo("report", SCREEN_TEXTS.report); break; }
        setPendingReportDescription(v === "1" ? "" : v);
        goTo("report_confirm", `Report ${pendingWasteRef.current}\nAddress: ${user?.province}, ${user?.district}, ${user?.sector}, ${user?.cell}, ${user?.village}, ${user?.houseNumber}\n\n1. Confirm & Submit\n2. Choose different type\n0. Back`);
        break;
      }
      case "report_confirm": {
        const wt = pendingWasteRef.current;
        if (v === "1") {
          if (!user || role !== "citizen" || !wt) { setView("smartwaste"); break; }
          const report = await addUssdRequest({
            userId: user.id,
            fullName: user.fullName,
            phone: user.phone,
            province: user.province,
            district: user.district,
            sector: user.sector,
            cell: user.cell,
            village: user.village,
            houseNumber: user.houseNumber,
            wasteTypes: [wt],
            description: ["Submitted via USSD simulator", pendingReportDescription].filter(Boolean).join(": "),
          });
          if (!report) { toast.error("USSD report could not be submitted. Please try again."); break; }
          pushHistory(`✓ ${wt} pickup requested`);
          goTo("report_success", `✓ ${wt} pickup requested!\n\nReference: ${report.id.slice(0, 8)}\nStatus: ${report.status}\n\n0. Back to menu`);
          setPendingReportDescription("");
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
      case "signInRequired": {
        if (v === "1") window.location.href = "/login";
        else if (v === "0") setView("smartwaste");
        break;
      }
      case "language": {
        if (v === "1") { setSelectedLanguage("en"); goTo("report", SCREEN_TEXTS.report); }
        else if (v === "2") { setSelectedLanguage("rw"); goTo("report", "Hitamo ubwoko bw'imyanda:\n1. Plastiki\n2. Ibora\n3. Ivange\n4. Iby'ikoranabuhanga\n5. Impapuro\n6. Ibirahure\n0. Gusubira inyuma"); }
        else if (v === "0") goTo("menu", SCREEN_TEXTS.menu);
        break;
      }
      case "phoneEntry": {
        if (v === "0") { goTo("language", SCREEN_TEXTS.language); break; }
        // Validate phone number: must be 10 digits, start with 07, 08, or 09 (Rwanda format)
        const phoneRegex = /^07[0-9]{8}$|^08[0-9]{8}$|^09[0-9]{8}$/;
        if (phoneRegex.test(v)) {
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
        if (v === "2") setView("voicecall");
        break;
      }
      case "status": {
        if (v === "0") goTo("menu", SCREEN_TEXTS.menu);
        else {
          const report = requests[Number(v) - 1];
          if (report) goTo("status_detail", `Report ${report.id.slice(0, 8)}\nStatus: ${report.status}\nWaste: ${report.wasteTypes.join(", ")}\nPickup: ${report.scheduledDate ? new Date(report.scheduledDate).toLocaleDateString() : "Not scheduled"}${report.timeSlot ? ` · ${report.timeSlot}` : ""}\n${report.responseNotes ? `Admin response: ${report.responseNotes}\n` : ""}\n0. Back`);
        }
        break;
      }
      case "status_detail": {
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
          const isTomorrow = slot.startsWith("Tomorrow");
          const isMorning = slot.includes("Morning");
          const dateOffset = isTomorrow ? 1 : 2;
          const date = new Date(Date.now() + dateOffset * 86400000);
          const timeSlot = isMorning ? "Morning (8:00 - 12:00)" : "Afternoon (13:00 - 17:00)";
          if (!user || role !== "citizen") { setView("smartwaste"); break; }
          if (!appointmentRequestId) { toast.error("Choose one of your reports before booking a pickup."); break; }
          const booking = await bookCitizenAppointment(appointmentRequestId, date.toISOString(), timeSlot);
          if (!booking) { toast.error("Pickup could not be booked for that report."); break; }
          pushHistory(`✓ Appointment: ${slot}`);
          goTo("book_success", `✓ Appointment booked!\nReport: ${appointmentRequestId.slice(0, 8)}\n${slot}\n\n0. Back to menu`);
        } else if (v === "2") {
          goTo("book_date", "Book appointment:\n\n1. Tomorrow Morning\n2. Tomorrow Afternoon\n3. Day after tomorrow\n   Morning\n4. Day after tomorrow\n   Afternoon\n0. Back");
        } else if (v === "0") {
          appointmentSlotRef.current = "";
          goTo("menu", SCREEN_TEXTS.menu);
        }
        break;
      }
      case "book_success": {
        if (v === "0") { appointmentSlotRef.current = ""; setAppointmentRequestId(null); goTo("menu", SCREEN_TEXTS.menu); }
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
          pendingEmergencyRef.current = emergencyMap[v];
          pushHistory(`⚠ Emergency: ${emergencyMap[v]}`);
          goTo("emergency_confirm", `⚠ EMERGENCY: ${emergencyMap[v]}\n\n1. Submit emergency report\n2. Go back\n0. Back to menu`);
        }
        break;
      }
      case "emergency_confirm": {
        if (v === "1" && user && role === "citizen") {
          const report = await addUssdRequest({
            userId: user.id, fullName: user.fullName, phone: user.phone,
            province: user.province, district: user.district, sector: user.sector,
            cell: user.cell, village: user.village, houseNumber: user.houseNumber,
            wasteTypes: ["Mixed"], description: `EMERGENCY - ${pendingEmergencyRef.current || "Urgent incident"} - Submitted via USSD`,
          });
          if (!report) {
            toast.error("Emergency report was not saved. Check your connection and try again.");
            break;
          }
          pushHistory(`✓ Emergency report ${report.id.slice(0, 8)} saved`);
          goTo("emergency_success", `✓ Emergency report saved\nReference: ${report.id.slice(0, 8)}\nStatus: ${report.status}\n\nContact emergency services directly if anyone is in immediate danger.\n\n0. Back to menu`);
          pendingEmergencyRef.current = null;
        } else if (v === "1") {
          setView("smartwaste");
        } else if (v === "2") {
          goTo("emergency", SCREEN_TEXTS.emergency);
        } else if (v === "0") {
          pendingEmergencyRef.current = null;
          goTo("menu", SCREEN_TEXTS.menu);
        }
        break;
      }
      case "emergency_success": {
        if (v === "0") { pendingEmergencyRef.current = null; goTo("menu", SCREEN_TEXTS.menu); }
        break;
      }
      case "community": {
        if (v === "0") { goTo("menu", SCREEN_TEXTS.menu); break; }
        const dates = nextUmugandaDates();
        if (v === "1") goTo("community_event_detail", `Next Umuganda\n${formatUmugandaDate(dates[0])}\n\nUmuganda is normally held on the last Saturday of each month.\n\n1. Open community page\n0. Back`);
        if (v === "2") goTo("community_events", `Upcoming monthly Umuganda dates:\n${dates.map((date, index) => `${index + 1}. ${formatUmugandaDate(date)}`).join("\n")}\n\nChoose a date for details, or 0. Back`);
        if (v === "3") setView("phoneCommunity");
        if (v === "4") goTo("community_about", `Umuganda is Rwanda's community service day, usually held on the last Saturday of each month.\nNext date: ${formatUmugandaDate(dates[0])}\n\n1. Open community page\n0. Back`);
        break;
      }
      case "community_events":
        if (v === "0") { goTo("community", SCREEN_TEXTS.community); break; }
        {
          const date = nextUmugandaDates()[Number(v) - 1];
          if (date) goTo("community_event_detail", `Umuganda date\n${formatUmugandaDate(date)}\n\nCheck the community page for locally organized events.\n\n1. Open community page\n0. Back`);
        }
        break;
      case "community_event_detail":
      case "community_about": {
        if (v === "1") setView("phoneCommunity");
        else if (v === "0") goTo("community", SCREEN_TEXTS.community);
        break;
      }
      case "rewards": {
        if (v === "0") { goTo("menu", SCREEN_TEXTS.menu); break; }
        if (v === "1") {
          const tier = getCurrentTier(user?.ecoPoints ?? 0);
          const pointsText = user
            ? `Your Points:\nEco Points: ${user.ecoPoints}\nTier: ${tier.name}\nReports: ${requests.length}${tier.nextThreshold ? `\nNext tier at ${tier.nextThreshold} points` : "\nTop tier reached"}\n\n0. Back`
            : "Your Points:\nPlease sign in to view points\n\n0. Back";
          goTo("rewards_points", pointsText);
        }
        if (v === "2") {
          const badges = user ? calculateEarnedBadges(user, requests.length, 0, 0) : [];
          const badgeText = user && badges.length
            ? `Earned badges (${badges.length}):\n${badges.map((badge) => `• ${badge.name}`).join("\n")}\n\nStreak and referral badges are not tracked in this phone service.\n\n0. Back`
            : user ? "No points or report badges earned yet.\nSubmit reports to unlock badges.\n\n0. Back" : "Sign in to view your badges.\n\n0. Back";
          goTo("rewards_badges", badgeText);
        }
        if (v === "3") setView("phoneRewards");
        if (v === "4") setView("phoneCommunity");
        break;
      }
      case "rewards_points":
      case "rewards_badges":
      {
        if (v === "0") goTo("rewards", SCREEN_TEXTS.rewards);
        break;
      }
      case "map": {
        if (v === "0") goTo("menu", SCREEN_TEXTS.menu);
        else if (v === "1" || v === "2") setView("phoneMaps");
        break;
      }
      case "profile": {
        if (v === "0") goTo("menu", SCREEN_TEXTS.menu);
        else if (v === "1") {
          if (user) setView("phoneProfile");
          else setView("smartwaste");
        }
        break;
      }
      case "help": {
        if (v === "0") { goTo("menu", SCREEN_TEXTS.menu); break; }
        if (v === "1") goTo("help_report", "To report waste:\n1. Choose a waste type\n2. Add a short description\n3. Confirm to save\n\n1. Start report\n0. Back");
        if (v === "2") {
          const scheduled = requests.filter((report) => report.scheduledDate);
          const scheduleText = scheduled.length
            ? `Your scheduled pickups:\n${scheduled.slice(0, 4).map((report) => `${formatUmugandaDate(new Date(report.scheduledDate!))} · ${report.timeSlot || "Time pending"} · ${report.id.slice(0, 8)} (${report.status})`).join("\n")}\n\n0. Back`
            : "No pickups are scheduled on your account.\n\n0. Back";
          goTo("help_schedule", scheduleText);
        }
        if (v === "3") { setDialed("+250788000000"); setView("dialer"); }
        if (v === "4") goTo("help_umuganda", `Umuganda is community service held on the last Saturday of the month.\nNext date: ${formatUmugandaDate(nextUmugandaDates()[0])}\n\n1. Open community page\n0. Back`);
        break;
      }
      case "help_report": {
        if (v === "0") goTo("help", SCREEN_TEXTS.help);
        else if (v === "1") {
          if (user && role === "citizen") goTo("language", SCREEN_TEXTS.language);
          else setView("smartwaste");
        }
        break;
      }
      case "help_schedule": {
        if (v === "0") goTo("help", SCREEN_TEXTS.help);
        break;
      }
      case "help_umuganda": {
        if (v === "1") setView("phoneCommunity");
        else if (v === "0") goTo("help", SCREEN_TEXTS.help);
        break;
      }
      case "community_challenges":
      case "community_leaderboard": {
        if (v === "1") setView("phoneCommunity");
        else if (v === "0") goTo("community", SCREEN_TEXTS.community);
        break;
      }
      default: {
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

  const dial = (key: string) => {
    setDialed((current) => current + key);
    if (phoneSettings.vibration && "vibrate" in navigator) navigator.vibrate(12);
  };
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
        <div className="relative w-[min(360px,calc(100vw-2rem))] rounded-[3rem] border-[4px] border-gray-800 bg-gray-900 shadow-2xl overflow-hidden">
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
                  <div className="text-white/80 text-sm mt-1 font-medium">{new Date().toLocaleDateString("en-US", { timeZone: "Africa/Kigali", weekday: "long", month: "long", day: "numeric" })}</div>
                </div>

                {/* App Grid */}
                <div className="flex-1 grid grid-cols-4 gap-4 mt-8 content-start">
                  {[
                    { name: "Smart Waste", icon: Recycle, color: "bg-emerald-500", onClick: () => setView(role === "admin" ? "adminDashboard" : role === "citizen" ? "citizenDashboard" : "smartwaste") },
                    { name: "Voice Report", icon: Phone, color: "bg-amber-500", onClick: () => setView("voicecall") },
                    { name: "Phone", icon: Phone, color: "bg-green-500", onClick: () => setView("dialer") },
                    { name: "Messages", icon: MessageCircle, color: "bg-green-500", onClick: () => setView("messages") },
                    { name: "Calendar", icon: Calendar, color: "bg-white", textCol: "text-red-500", onClick: () => setView("phoneCalendar") },
                    { name: "Camera", icon: Camera, color: "bg-gray-200", textCol: "text-gray-600", onClick: () => setView("photos") },
                    { name: "Photos", icon: ImageIcon, color: "bg-white", textCol: "text-blue-500", onClick: () => setView("photos") },
                    { name: "Maps", icon: MapPin, color: "bg-green-100", textCol: "text-green-600", onClick: () => setView("phoneMaps") },
                    { name: "Weather", icon: Cloud, color: "bg-blue-400", onClick: () => setView("phoneWeather") },
                    { name: "Clock", icon: Clock, color: "bg-black", onClick: () => setView("phoneClock") },
                    { name: "Settings", icon: Settings, color: "bg-gray-300", textCol: "text-gray-600", onClick: () => setView("phoneSettings") },
                    { name: "Browser", icon: Compass, color: "bg-blue-500", onClick: () => setView("phoneBrowser") },
                  ].map((app, i) => (
                    <button key={app.name} onClick={app.onClick} title={app.name} aria-label={`Open ${app.name}`} className="flex flex-col items-center gap-1">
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
                    { icon: Calendar, color: "bg-red-500", onClick: () => setView("phoneCalendar"), label: "Calendar" },
                  ].map((app, i) => (
                    <button key={app.label} onClick={app.onClick} className={`w-12 h-12 rounded-xl ${app.color} ${app.textCol || "text-white"} flex items-center justify-center shadow-lg hover:scale-110 transition-transform`} title={app.label} aria-label={`Open ${app.label}`}>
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
                  <button onClick={() => setView("home")} className="text-blue-400" aria-label="Back to phone home"><ChevronLeft className="w-6 h-6" /></button>
                  <div className="flex-1 text-center">
                    <h2 className="text-white font-semibold">Smart Waste</h2>
                  </div>
                  <div className="w-6" />
                </div>

                {role === "citizen" && user ? (
                  <div className="flex-1 overflow-y-auto p-4">
                    <div className="mb-4 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-white">
                      <p className="text-xs text-emerald-200">Welcome back</p>
                      <p className="mt-1 text-lg font-semibold">{user.fullName}</p>
                      <p className="mt-1 text-xs text-white/60">{[user.sector, user.district].filter(Boolean).join(", ")}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 mb-4">
                      <button onClick={() => openUssdScreen("report", SCREEN_TEXTS.report)} className="flex flex-col items-center gap-2 rounded-2xl bg-emerald-600 p-4 text-white transition-colors hover:bg-emerald-500"><Trash2 className="h-7 w-7" /><span className="text-sm font-semibold">Report waste</span></button>
                      <button onClick={() => setView("citizenDashboard")} className="flex flex-col items-center gap-2 rounded-2xl bg-blue-600 p-4 text-white transition-colors hover:bg-blue-500"><LayoutDashboard className="h-7 w-7" /><span className="text-sm font-semibold">My dashboard</span></button>
                    </div>
                    <div className="mb-4 rounded-2xl bg-gray-800 p-4">
                      <h3 className="mb-3 text-xs uppercase tracking-wider text-gray-400">My services</h3>
                      <div className="space-y-2">
                        {[
                          { name: "Dashboard", icon: LayoutDashboard, color: "bg-emerald-500", screen: "citizenDashboard" as PhoneView },
                          { name: "My Reports", icon: FileText, color: "bg-blue-500", screen: "phoneReports" as PhoneView },
                          { name: "Community", icon: Users, color: "bg-purple-500", screen: "phoneCommunity" as PhoneView },
                          { name: "Rewards", icon: Gift, color: "bg-amber-500", screen: "phoneRewards" as PhoneView },
                          { name: "Profile", icon: User, color: "bg-slate-600", screen: "phoneProfile" as PhoneView },
                        ].map((item) => <button key={item.name} onClick={() => setView(item.screen)} className="flex w-full items-center gap-3 rounded-xl p-3 transition-colors hover:bg-gray-700"><span className={`grid h-10 w-10 place-items-center rounded-lg ${item.color}`}><item.icon className="h-5 w-5 text-white" /></span><span className="font-medium text-white">{item.name}</span><ChevronRight className="ml-auto h-5 w-5 text-gray-500" /></button>)}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-gray-800 p-4">
                      <h3 className="mb-3 text-xs uppercase tracking-wider text-gray-400">USSD</h3>
                      <button onClick={() => openUssdScreen("menu", SCREEN_TEXTS.menu)} className="w-full rounded-xl bg-green-600 p-3 text-center text-white transition-colors hover:bg-green-500"><span className="block text-lg font-bold">*123#</span><span className="text-xs opacity-80">Open USSD services</span></button>
                    </div>
                  </div>
                ) : role === "admin" ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center text-white">
                    <span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-500"><ShieldCheck className="h-7 w-7" /></span>
                    <div><h3 className="text-lg font-semibold">Administrator signed in</h3><p className="mt-1 text-sm text-white/60">Review and manage reports from this phone.</p></div>
                    <Button onClick={() => setView("adminDashboard")}>Open phone dashboard</Button>
                    <Button variant="outline" onClick={() => window.location.href = "/admin"}>Open website dashboard</Button>
                    <Button variant="ghost" onClick={async () => { await logout(); setView("home"); }}>Sign out</Button>
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto p-4 text-white">
                    <div className="mb-4 text-center">
                      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500"><Recycle className="h-6 w-6" /></span>
                      <h3 className="mt-3 text-lg font-semibold">Citizen account</h3>
                      <p className="mt-1 text-xs text-white/60">Sign in or create an account without leaving your phone.</p>
                    </div>
                    <div className="mb-4 grid grid-cols-2 rounded-xl bg-gray-800 p-1">
                      <button onClick={() => setPhoneAuthMode("signin")} className={`rounded-lg py-2 text-sm ${phoneAuthMode === "signin" ? "bg-emerald-600 text-white" : "text-gray-300"}`}>Sign in</button>
                      <button onClick={() => setPhoneAuthMode("register")} className={`rounded-lg py-2 text-sm ${phoneAuthMode === "register" ? "bg-emerald-600 text-white" : "text-gray-300"}`}>Register</button>
                    </div>
                    {phoneAuthMode === "signin" ? (
                      <form onSubmit={(event) => { event.preventDefault(); void signInFromPhone(); }} className="space-y-3 rounded-2xl bg-gray-800 p-4">
                        <label className="block text-xs text-gray-300" htmlFor="phone-signin-id">National ID, phone, email or admin username</label>
                        <input id="phone-signin-id" autoComplete="username" value={phoneIdentifier} onChange={(event) => setPhoneIdentifier(event.target.value)} placeholder="Account or username" className="h-11 w-full rounded-xl border border-gray-600 bg-gray-900 px-3 text-sm text-white placeholder:text-gray-500" />
                        <label className="block text-xs text-gray-300" htmlFor="phone-signin-password">Password</label>
                        <input id="phone-signin-password" type="password" autoComplete="current-password" value={phonePassword} onChange={(event) => setPhonePassword(event.target.value)} placeholder="Password" className="h-11 w-full rounded-xl border border-gray-600 bg-gray-900 px-3 text-sm text-white placeholder:text-gray-500" />
                        <Button type="submit" disabled={phoneAuthLoading} className="w-full">{phoneAuthLoading ? "Signing in..." : "Sign in"}</Button>
                      </form>
                    ) : (
                      <div className="space-y-3 rounded-2xl bg-gray-800 p-4">
                        <input aria-label="Full name" value={phoneRegistration.fullName} onChange={(event) => updatePhoneRegistration("fullName", event.target.value)} placeholder="Full name" className="h-10 w-full rounded-xl border border-gray-600 bg-gray-900 px-3 text-sm text-white" />
                        <input aria-label="National ID" value={phoneRegistration.nationalId} onChange={(event) => updatePhoneRegistration("nationalId", event.target.value)} placeholder="National ID" className="h-10 w-full rounded-xl border border-gray-600 bg-gray-900 px-3 text-sm text-white" />
                        <input aria-label="Phone number" value={phoneRegistration.phone} onChange={(event) => updatePhoneRegistration("phone", event.target.value)} placeholder="Phone number" className="h-10 w-full rounded-xl border border-gray-600 bg-gray-900 px-3 text-sm text-white" />
                        <input aria-label="Email" type="email" value={phoneRegistration.email} onChange={(event) => updatePhoneRegistration("email", event.target.value)} placeholder="Email (optional)" className="h-10 w-full rounded-xl border border-gray-600 bg-gray-900 px-3 text-sm text-white" />
                        <select aria-label="Province" value={phoneRegistration.province} onChange={(event) => updatePhoneRegistration("province", event.target.value)} className="h-10 w-full rounded-xl border border-gray-600 bg-gray-900 px-3 text-sm text-white"><option value="">Choose province</option>{Object.keys(RWANDA_LOCATIONS).map((value) => <option key={value} value={value}>{value}</option>)}</select>
                        <select aria-label="District" value={phoneRegistration.district} disabled={!phoneRegistration.province} onChange={(event) => updatePhoneRegistration("district", event.target.value)} className="h-10 w-full rounded-xl border border-gray-600 bg-gray-900 px-3 text-sm text-white"><option value="">Choose district</option>{phoneDistricts.map((value) => <option key={value} value={value}>{value}</option>)}</select>
                        <select aria-label="Sector" value={phoneRegistration.sector} disabled={!phoneRegistration.district} onChange={(event) => updatePhoneRegistration("sector", event.target.value)} className="h-10 w-full rounded-xl border border-gray-600 bg-gray-900 px-3 text-sm text-white"><option value="">Choose sector</option>{phoneSectors.map((value) => <option key={value} value={value}>{value}</option>)}</select>
                        <input aria-label="Cell" value={phoneRegistration.cell} onChange={(event) => updatePhoneRegistration("cell", event.target.value)} placeholder="Cell" className="h-10 w-full rounded-xl border border-gray-600 bg-gray-900 px-3 text-sm text-white" />
                        <input aria-label="Village" value={phoneRegistration.village} onChange={(event) => updatePhoneRegistration("village", event.target.value)} placeholder="Village" className="h-10 w-full rounded-xl border border-gray-600 bg-gray-900 px-3 text-sm text-white" />
                        <input aria-label="House or street" value={phoneRegistration.houseNumber} onChange={(event) => updatePhoneRegistration("houseNumber", event.target.value)} placeholder="House / street" className="h-10 w-full rounded-xl border border-gray-600 bg-gray-900 px-3 text-sm text-white" />
                        <input aria-label="Create password" type="password" value={phoneRegistration.password} onChange={(event) => updatePhoneRegistration("password", event.target.value)} placeholder="Password (8+ characters)" className="h-10 w-full rounded-xl border border-gray-600 bg-gray-900 px-3 text-sm text-white" />
                        <Button type="button" disabled={phoneAuthLoading} onClick={() => void registerFromPhone()} className="w-full">{phoneAuthLoading ? "Creating account..." : "Create citizen account"}</Button>
                      </div>
                    )}
                  </div>
                )}

                <div className="p-4 flex justify-center">
                  <div className="w-32 h-1 bg-white/30 rounded-full" />
                </div>
              </div>
            )}

            {view === "adminDashboard" && (
              <div className="absolute inset-0 flex flex-col bg-slate-950 text-white">
                <div className="flex items-center border-b border-white/10 p-4">
                  <button onClick={() => setView("smartwaste")} className="text-emerald-300" aria-label="Back to Smart Waste"><ChevronLeft className="h-6 w-6" /></button>
                  <h2 className="flex-1 text-center text-sm font-semibold">Admin on phone</h2>
                  <button onClick={() => { void loadRequests(); void loadAdminStats(); }} className="grid h-8 w-8 place-items-center text-emerald-300" aria-label="Refresh admin data"><RefreshCw className="h-5 w-5" /></button>
                </div>
                <div className="flex-1 space-y-4 overflow-y-auto p-4">
                  <div>
                    <p className="text-xs text-slate-400">Smart Waste Rwanda</p>
                    <h3 className="mt-1 text-xl font-bold">Administrator</h3>
                    <p className="mt-1 text-xs text-slate-400">Review incoming reports and update their status.</p>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: "Pending", value: requests.filter((report) => report.status === "Pending").length },
                      { label: "Reports", value: requests.length },
                      { label: "Citizens", value: citizenCount },
                    ].map((stat) => <div key={stat.label} className="rounded-xl border border-white/10 bg-white/5 p-3 text-center"><p className="text-lg font-bold">{stat.value}</p><p className="text-[10px] text-slate-400">{stat.label}</p></div>)}
                  </div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Latest reports</h3>
                    <span className="text-[10px] text-slate-400">{ussdReportCount} via USSD</span>
                  </div>
                  {requests.slice(0, 20).map((report) => (
                    <div key={report.id} className="rounded-xl border border-white/10 bg-slate-900 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold">{report.wasteTypes.join(", ")} · {report.id.slice(0, 8)}</p>
                          <p className="mt-1 truncate text-[10px] text-slate-400">{report.fullName} · {report.sector}, {report.district}</p>
                        </div>
                        <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-1 text-[10px] text-emerald-200">{report.status}</span>
                      </div>
                      {report.status === "Pending" ? (
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <Button size="sm" onClick={async () => { await updateRequest(report.id, { status: "Scheduled", responseNotes: "Your waste pickup request has been accepted." }); toast.success("Report accepted"); }}>Accept</Button>
                          <Button size="sm" variant="outline" onClick={async () => { await updateRequest(report.id, { status: "Rejected", responseNotes: "This request was declined by the administration." }); toast.success("Report rejected"); }}>Reject</Button>
                        </div>
                      ) : report.status === "Scheduled" || report.status === "In Progress" ? (
                        <Button size="sm" className="mt-3 w-full" onClick={async () => { await updateRequest(report.id, { status: "Completed" }); toast.success("Report completed"); }}>Mark completed</Button>
                      ) : null}
                    </div>
                  ))}
                  {!requests.length && <p className="rounded-xl border border-white/10 bg-slate-900 p-4 text-center text-xs text-slate-400">No reports yet.</p>}
                  <Button variant="outline" className="w-full" onClick={() => window.location.href = "/admin"}>Open full website dashboard</Button>
                  <Button variant="ghost" className="w-full" onClick={async () => { await logout(); setView("home"); }}>Sign out</Button>
                </div>
                <div className="flex justify-center border-t border-white/10 p-3"><div className="h-1 w-32 rounded-full bg-white/30" /></div>
              </div>
            )}

            {view === "citizenDashboard" && (
              <div className="absolute inset-0 flex flex-col bg-slate-950 text-white">
                <div className="flex items-center border-b border-white/10 p-4">
                  <button onClick={() => setView("smartwaste")} className="text-emerald-300" aria-label="Back to Smart Waste menu"><ChevronLeft className="h-6 w-6" /></button>
                  <h2 className="flex-1 text-center text-sm font-semibold">Citizen Dashboard</h2>
                  <button onClick={() => setView("phoneProfile")} className="grid h-8 w-8 place-items-center rounded-full bg-emerald-500 font-semibold" aria-label="Open profile">{user?.fullName.charAt(0) || "C"}</button>
                </div>
                {role === "citizen" && user ? (
                  <div className="flex-1 space-y-4 overflow-y-auto p-4">
                    <div>
                      <p className="text-xs text-slate-400">Smart Waste Rwanda</p>
                      <h3 className="mt-1 text-xl font-bold">Muraho, {user.fullName.split(" ")[0]}</h3>
                      <p className="mt-1 text-xs text-slate-400">{[user.sector, user.district].filter(Boolean).join(", ")}</p>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: "Reports", value: requests.length },
                        { label: "Scheduled", value: requests.filter((report) => report.status === "Scheduled").length },
                        { label: "Completed", value: requests.filter((report) => report.status === "Completed").length },
                      ].map((stat) => <div key={stat.label} className="rounded-xl border border-white/10 bg-white/5 p-3 text-center"><p className="text-lg font-bold">{stat.value}</p><p className="text-[10px] text-slate-400">{stat.label}</p></div>)}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={() => openUssdScreen("report", SCREEN_TEXTS.report)} className="flex min-h-16 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-2 text-xs font-semibold"><Trash2 className="h-4 w-4" /> Report waste</button>
                      <button onClick={() => requests.length ? setView("phoneReports") : openUssdScreen("report", SCREEN_TEXTS.report)} className="flex min-h-16 items-center justify-center gap-2 rounded-xl bg-blue-600 px-2 text-xs font-semibold"><Calendar className="h-4 w-4" /> Schedule pickup</button>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-slate-900 p-4">
                      <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold">Recent reports</h3><button onClick={() => setView("phoneReports")} className="text-xs text-emerald-300">View all</button></div>
                      {requests.slice(0, 3).map((report) => <button key={report.id} onClick={() => { setPhoneReportReturnView("citizenDashboard"); setSelectedPhoneReportId(report.id); setView("phoneReportDetail"); }} className="mb-2 flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 p-3 text-left last:mb-0"><span className="min-w-0"><span className="block truncate text-xs font-medium">{report.wasteTypes.join(", ")} · {report.id.slice(0, 8)}</span><span className="mt-1 block truncate text-[10px] text-slate-400">{report.sector}, {report.district}</span></span><span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-1 text-[10px] text-emerald-200">{report.status}</span></button>)}
                      {!requests.length && <p className="text-xs text-slate-400">No reports yet. Start with Report waste.</p>}
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-slate-900 p-4"><h3 className="text-sm font-semibold">Saved address</h3><p className="mt-2 text-xs leading-relaxed text-slate-300">{[user.province, user.district, user.sector, user.cell, user.village, user.houseNumber].filter(Boolean).join(", ")}</p></div>
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center"><User className="h-8 w-8 text-emerald-300" /><p className="text-sm">Sign in as a citizen to open your personal dashboard.</p><Button size="sm" onClick={() => openUssdScreen("signInRequired", SCREEN_TEXTS.signInRequired)}>Sign in</Button></div>
                )}
                <div className="grid grid-cols-4 border-t border-white/10 bg-slate-900 px-1 py-2">
                  {[["Home", "citizenDashboard"], ["Reports", "phoneReports"], ["USSD", "ussd"], ["Profile", "phoneProfile"]].map(([label, target]) => <button key={label} onClick={() => target === "ussd" ? openUssdScreen("menu", SCREEN_TEXTS.menu) : setView(target as PhoneView)} className="py-2 text-[10px] text-slate-300">{label}</button>)}
                </div>
              </div>
            )}

            {view === "phoneReports" && (
              <div className="absolute inset-0 flex flex-col bg-slate-950 text-white">
                <div className="flex items-center border-b border-white/10 p-4"><button onClick={() => setView(role === "admin" ? "adminDashboard" : "citizenDashboard")} className="text-emerald-300" aria-label="Back to dashboard"><ChevronLeft className="h-6 w-6" /></button><h2 className="flex-1 text-center text-sm font-semibold">My Reports</h2><span className="w-6" /></div>
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {requests.map((report) => <button key={report.id} onClick={() => { setPhoneReportReturnView("phoneReports"); setSelectedPhoneReportId(report.id); setView("phoneReportDetail"); }} className="w-full rounded-2xl border border-white/10 bg-slate-900 p-4 text-left"><div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">{report.wasteTypes.join(", ")}</span><span className="rounded-full bg-emerald-500/15 px-2 py-1 text-[10px] text-emerald-200">{report.status}</span></div><p className="mt-2 text-[11px] text-slate-400">{report.id.slice(0, 8)} · {new Date(report.createdAt).toLocaleDateString()}</p><p className="mt-1 truncate text-xs text-slate-300">{[report.sector, report.district, report.village].filter(Boolean).join(", ")}</p>{report.scheduledDate && <p className="mt-2 text-xs text-blue-200">Pickup: {new Date(report.scheduledDate).toLocaleDateString()} · {report.timeSlot}</p>}</button>)}
                  {!requests.length && <p className="py-10 text-center text-sm text-slate-400">No reports on this account yet.</p>}
                </div>
                <Button className="m-4 mt-0" onClick={() => openUssdScreen("report", SCREEN_TEXTS.report)}><Trash2 className="mr-2 h-4 w-4" /> Report waste</Button>
              </div>
            )}

            {view === "phoneReportDetail" && selectedPhoneReport && (
              <div className="absolute inset-0 flex flex-col bg-slate-950 text-white">
                <div className="flex items-center border-b border-white/10 p-4"><button onClick={() => setView(phoneReportReturnView)} className="text-emerald-300" aria-label="Back to previous screen"><ChevronLeft className="h-6 w-6" /></button><h2 className="flex-1 text-center text-sm font-semibold">Report {selectedPhoneReport.id.slice(0, 8)}</h2><span className="w-6" /></div>
                <div className="flex-1 space-y-4 overflow-y-auto p-4">
                  <div className="flex items-center justify-between"><span className="text-sm font-semibold">{selectedPhoneReport.wasteTypes.join(", ")}</span><span className="rounded-full bg-emerald-500/15 px-2 py-1 text-xs text-emerald-200">{selectedPhoneReport.status}</span></div>
                  <section className="rounded-xl border border-white/10 bg-slate-900 p-4"><h3 className="text-xs font-semibold text-slate-300">Complete address</h3><p className="mt-2 text-sm">{[selectedPhoneReport.province, selectedPhoneReport.district, selectedPhoneReport.sector, selectedPhoneReport.cell, selectedPhoneReport.village, selectedPhoneReport.houseNumber].filter(Boolean).join(", ")}</p></section>
                  <section className="rounded-xl border border-white/10 bg-slate-900 p-4"><h3 className="text-xs font-semibold text-slate-300">Description</h3><p className="mt-2 text-sm">{selectedPhoneReport.description || "No additional details."}</p></section>
                  <section className="rounded-xl border border-white/10 bg-slate-900 p-4"><h3 className="text-xs font-semibold text-slate-300">Pickup</h3><p className="mt-2 text-sm">{selectedPhoneReport.scheduledDate ? `${new Date(selectedPhoneReport.scheduledDate).toLocaleDateString()} · ${selectedPhoneReport.timeSlot || "Time to be confirmed"}` : "Not scheduled yet"}</p></section>
                  {selectedPhoneReport.responseNotes && <section className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4"><h3 className="text-xs font-semibold text-emerald-200">Response</h3><p className="mt-2 text-sm">{selectedPhoneReport.responseNotes}</p></section>}
                </div>
                {role === "citizen" && selectedPhoneReport.status !== "Completed" && selectedPhoneReport.status !== "Rejected" && <Button className="m-4 mt-0" onClick={() => { setAppointmentRequestId(selectedPhoneReport.id); openUssdScreen("book_date", `Book pickup for report ${selectedPhoneReport.id.slice(0, 8)}:\n\n1. Tomorrow Morning\n2. Tomorrow Afternoon\n3. Day after tomorrow Morning\n4. Day after tomorrow Afternoon\n0. Back`); }}><Calendar className="mr-2 h-4 w-4" /> Book pickup</Button>}
              </div>
            )}

            {view === "phoneProfile" && (
              <div className="absolute inset-0 flex flex-col bg-slate-950 text-white">
                <div className="flex items-center border-b border-white/10 p-4"><button onClick={() => setView(role === "admin" ? "adminDashboard" : "citizenDashboard")} className="text-emerald-300" aria-label="Back to dashboard"><ChevronLeft className="h-6 w-6" /></button><h2 className="flex-1 text-center text-sm font-semibold">My Profile</h2><span className="w-6" /></div>
                <div className="flex-1 space-y-4 overflow-y-auto p-4">
                  {user ? <><section className="rounded-xl border border-white/10 bg-slate-900 p-4"><p className="text-lg font-semibold">{user.fullName}</p><p className="mt-1 text-xs capitalize text-emerald-300">{role}</p><p className="mt-1 text-xs text-slate-400">{user.email || user.phone}</p><p className="mt-3 text-xs leading-relaxed text-slate-300">{[user.province, user.district, user.sector, user.cell, user.village, user.houseNumber].filter(Boolean).join(", ") || "No address on file"}</p></section><p className="text-xs text-slate-400">This phone profile is read-only.</p><Button variant="outline" onClick={() => openPhoneBrowser(role === "admin" ? "/admin" : "/dashboard")}>Open account dashboard</Button><Button variant="ghost" onClick={async () => { await logout(); setView("home"); }}>Sign out</Button></> : <><p className="text-sm">Sign in to see your personal profile.</p><Button onClick={() => openUssdScreen("signInRequired", SCREEN_TEXTS.signInRequired)}>Sign in</Button></>}
                </div>
              </div>
            )}

            {(view === "phoneCommunity" || view === "phoneRewards") && (
              <div className="absolute inset-0 flex flex-col bg-slate-950 text-white">
                <div className="flex items-center border-b border-white/10 p-4"><button onClick={() => setView(role === "admin" ? "adminDashboard" : "citizenDashboard")} className="text-emerald-300" aria-label="Back to dashboard"><ChevronLeft className="h-6 w-6" /></button><h2 className="flex-1 text-center text-sm font-semibold">{view === "phoneCommunity" ? "Community" : "Eco Rewards"}</h2><span className="w-6" /></div>
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {view === "phoneCommunity" ? <>
                    <section className="rounded-xl border border-white/10 bg-slate-900 p-4"><p className="text-xs text-slate-400">Next Umuganda</p><p className="mt-2 text-lg font-semibold">{formatUmugandaDate(nextUmugandaDates()[0])}</p><p className="mt-1 text-xs text-slate-400">Community service day is normally the last Saturday of each month.</p></section>
                    <h3 className="pt-2 text-xs font-semibold uppercase text-slate-400">Upcoming dates</h3>
                    {nextUmugandaDates().map((date) => <div key={date.toISOString()} className="flex items-center gap-3 rounded-xl border border-white/10 bg-slate-900 p-3"><Users className="h-4 w-4 text-emerald-300" /><span className="text-sm">{formatUmugandaDate(date)}</span></div>)}
                    <Button className="w-full" onClick={() => openPhoneBrowser(role === "admin" ? "/admin" : "/community")}>Open community website</Button>
                  </> : <>
                    <section className="rounded-xl border border-white/10 bg-slate-900 p-4"><p className="text-xs text-slate-400">Current balance</p><p className="mt-2 text-3xl font-semibold">{user?.ecoPoints ?? 0} <span className="text-sm font-normal text-slate-400">points</span></p><p className="mt-1 text-xs text-emerald-300">{getCurrentTier(user?.ecoPoints ?? 0).name}</p>{user && <p className="mt-2 text-xs text-slate-400">{calculateEarnedBadges(user, requests.length, 0, 0).length} earned badges · {requests.length} reports</p>}</section>
                    <h3 className="pt-2 text-xs font-semibold uppercase text-slate-400">Reward catalog</h3>
                    {REWARDS.filter((reward) => reward.available).slice(0, 6).map((reward) => <div key={reward.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-slate-900 p-3"><span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-500/15 text-lg">{reward.icon}</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium">{reward.name}</span><span className="text-[10px] text-slate-400">{reward.pointsCost} points</span></span></div>)}
                    <Button className="w-full" onClick={() => openPhoneBrowser(role === "admin" ? "/admin" : "/rewards")}>Browse rewards on website</Button>
                  </>}
                </div>
              </div>
            )}

            {view === "phoneCalendar" && (
              <div className="absolute inset-0 flex flex-col bg-slate-950 text-white">
                <div className="flex items-center border-b border-white/10 p-4"><button onClick={() => setView("home")} className="text-emerald-300" aria-label="Back to phone home"><ChevronLeft className="h-6 w-6" /></button><h2 className="flex-1 text-center text-sm font-semibold">Pickup calendar</h2><span className="w-6" /></div>
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  <div className="rounded-xl border border-white/10 bg-slate-900 p-4"><p className="text-xs text-slate-400">Today · Kigali</p><p className="mt-1 text-lg font-semibold">{new Date().toLocaleDateString("en-GB", { timeZone: "Africa/Kigali", weekday: "long", month: "long", day: "numeric" })}</p><p className="mt-1 text-sm text-emerald-300">{timeStr}</p></div>
                  {requests.filter((report) => report.scheduledDate).sort((a, b) => new Date(a.scheduledDate!).getTime() - new Date(b.scheduledDate!).getTime()).map((report) => <button key={report.id} onClick={() => { setPhoneReportReturnView("phoneCalendar"); setSelectedPhoneReportId(report.id); setView("phoneReportDetail"); }} className="w-full rounded-xl border border-white/10 bg-slate-900 p-4 text-left"><div className="flex items-start justify-between gap-2"><span className="text-sm font-semibold">{report.wasteTypes.join(", ")}</span><span className="rounded-full bg-emerald-500/15 px-2 py-1 text-[10px] text-emerald-200">{report.status}</span></div><p className="mt-2 text-xs text-slate-300">{new Date(report.scheduledDate!).toLocaleDateString()} · {report.timeSlot || "Time to be confirmed"}</p><p className="mt-1 text-[10px] text-slate-400">{[report.sector, report.district].filter(Boolean).join(", ")} · {report.id.slice(0, 8)}</p></button>)}
                  {!requests.some((report) => report.scheduledDate) && <div className="rounded-xl border border-dashed border-white/15 p-6 text-center"><Calendar className="mx-auto h-8 w-8 text-slate-500" /><p className="mt-3 text-sm font-medium">No pickups scheduled</p><p className="mt-1 text-xs text-slate-400">Scheduled collections will appear here.</p></div>}
                </div>
                {role === "citizen" && <Button className="m-4 mt-0" onClick={() => requests.length ? setView("phoneReports") : openUssdScreen("report", SCREEN_TEXTS.report)}>Schedule a pickup</Button>}
              </div>
            )}

            {view === "phoneMaps" && (
              <div className="absolute inset-0 flex flex-col bg-slate-950 text-white">
                <div className="flex items-center border-b border-white/10 p-4"><button onClick={() => setView("home")} className="text-emerald-300" aria-label="Back to phone home"><ChevronLeft className="h-6 w-6" /></button><h2 className="flex-1 text-center text-sm font-semibold">Maps</h2><span className="w-6" /></div>
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {user && <div className="rounded-xl border border-white/10 bg-slate-900 p-4"><p className="text-xs text-slate-400">Saved address</p><p className="mt-2 text-sm">{[user.houseNumber, user.village, user.cell, user.sector, user.district, user.province].filter(Boolean).join(", ") || "No address saved"}</p><Button size="sm" className="mt-3 w-full" onClick={() => openPhoneBrowser(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([user.houseNumber, user.village, user.cell, user.sector, user.district, user.province, "Rwanda"].filter(Boolean).join(", "))}`)}><Navigation className="mr-2 h-4 w-4" />Open in Maps</Button></div>}
                  <h3 className="pt-2 text-xs font-semibold uppercase text-slate-400">Report locations</h3>
                  {requests.slice(0, 12).map((report) => <button key={report.id} onClick={() => openPhoneBrowser(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([report.houseNumber, report.village, report.cell, report.sector, report.district, report.province, "Rwanda"].filter(Boolean).join(", "))}`)} className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-slate-900 p-3 text-left"><MapPin className="h-5 w-5 shrink-0 text-emerald-300" /><span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium">{report.wasteTypes.join(", ")} · {report.id.slice(0, 8)}</span><span className="mt-1 block truncate text-[10px] text-slate-400">{[report.sector, report.district, report.province].filter(Boolean).join(", ")}</span></span><ExternalLink className="h-4 w-4 text-slate-500" /></button>)}
                  {!requests.length && <p className="rounded-xl border border-dashed border-white/15 p-5 text-center text-xs text-slate-400">Sign in to see saved and report locations.</p>}
                  <Button variant="outline" className="w-full" onClick={() => openPhoneBrowser("https://www.google.com/maps/search/?api=1&query=Kigali%2C%20Rwanda")}>Explore Kigali</Button>
                </div>
              </div>
            )}

            {view === "phoneWeather" && (
              <div className="absolute inset-0 flex flex-col bg-slate-950 text-white">
                <div className="flex items-center border-b border-white/10 p-4"><button onClick={() => setView("home")} className="text-emerald-300" aria-label="Back to phone home"><ChevronLeft className="h-6 w-6" /></button><h2 className="flex-1 text-center text-sm font-semibold">Kigali weather</h2><button onClick={() => setWeatherRefresh((value) => value + 1)} className="grid h-8 w-8 place-items-center text-emerald-300" aria-label="Refresh weather"><RefreshCw className="h-4 w-4" /></button></div>
                <div className="flex flex-1 flex-col items-center justify-center p-5">
                  {weatherStatus === "loading" && <><Cloud className="h-12 w-12 animate-pulse text-sky-300" /><p className="mt-4 text-sm text-slate-300">Loading current conditions…</p></>}
                  {weatherStatus === "error" && <><Cloud className="h-12 w-12 text-slate-500" /><p className="mt-4 text-sm font-semibold">Weather unavailable</p><p className="mt-2 text-center text-xs text-slate-400">Check your internet connection and refresh.</p><Button size="sm" className="mt-4" onClick={() => setWeatherRefresh((value) => value + 1)}>Try again</Button></>}
                  {weatherStatus === "ready" && weather && <><p className="text-sm text-slate-400">Kigali, Rwanda · Live</p><div className="mt-4 flex items-center gap-3"><Sun className="h-12 w-12 text-amber-300" /><span className="text-6xl font-light">{Math.round(weather.temperature)}°</span></div><p className="mt-2 text-sm">{weatherDescription(weather.code)}</p><p className="mt-1 text-xs text-slate-400">Feels like {Math.round(weather.feelsLike)}°</p><div className="mt-8 grid w-full grid-cols-2 gap-2">{[["Today high/low", `${Math.round(weather.high)}° / ${Math.round(weather.low)}°`], ["Rain chance", `${weather.rain}%`], ["Wind", `${Math.round(weather.wind)} km/h`], ["Location", "Kigali"]].map(([label, value]) => <div key={label} className="rounded-xl border border-white/10 bg-white/5 p-3"><p className="text-[10px] text-slate-400">{label}</p><p className="mt-1 text-sm font-semibold">{value}</p></div>)}</div><p className="mt-4 text-[10px] text-slate-500">Weather data by Open-Meteo</p></>}
                </div>
              </div>
            )}

            {view === "phoneClock" && (
              <div className="absolute inset-0 flex flex-col bg-slate-950 text-white">
                <div className="flex items-center border-b border-white/10 p-4"><button onClick={() => setView("home")} className="text-emerald-300" aria-label="Back to phone home"><ChevronLeft className="h-6 w-6" /></button><h2 className="flex-1 text-center text-sm font-semibold">Clock · Kigali</h2><span className="w-6" /></div>
                <div className="flex-1 overflow-y-auto p-5">
                  <div className="py-8 text-center"><p className="text-6xl font-light tabular-nums">{timeStr}</p><p className="mt-2 text-sm text-slate-400">Africa/Kigali · CAT (UTC+2)</p><p className="mt-1 text-xs text-slate-500">{new Date().toLocaleDateString("en-GB", { timeZone: "Africa/Kigali", weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p></div>
                  <h3 className="mb-3 text-xs font-semibold uppercase text-slate-400">Upcoming pickups</h3>
                  {requests.filter((report) => report.scheduledDate).slice(0, 8).map((report) => <div key={report.id} className="mb-2 flex items-center gap-3 rounded-xl border border-white/10 bg-slate-900 p-3"><Clock className="h-4 w-4 text-emerald-300" /><span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium">{report.wasteTypes.join(", ")}</span><span className="mt-1 block text-[10px] text-slate-400">{new Date(report.scheduledDate!).toLocaleDateString()} · {report.timeSlot}</span></span><span className="text-[10px] text-emerald-200">{report.status}</span></div>)}
                  {!requests.some((report) => report.scheduledDate) && <p className="rounded-xl border border-dashed border-white/15 p-4 text-center text-xs text-slate-400">No pickup reminders yet.</p>}
                </div>
              </div>
            )}

            {view === "phoneSettings" && (
              <div className="absolute inset-0 flex flex-col bg-slate-950 text-white">
                <div className="flex items-center border-b border-white/10 p-4"><button onClick={() => setView("home")} className="text-emerald-300" aria-label="Back to phone home"><ChevronLeft className="h-6 w-6" /></button><h2 className="flex-1 text-center text-sm font-semibold">Phone settings</h2><span className="w-6" /></div>
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  <div className="rounded-xl border border-white/10 bg-slate-900 p-4"><p className="text-xs font-semibold uppercase text-slate-400">Feedback</p><button role="switch" aria-checked={phoneSettings.vibration} onClick={() => setPhoneSettings((current) => ({ vibration: !current.vibration }))} className="mt-3 flex w-full items-center gap-3 text-left"><span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-700"><Vibrate className="h-4 w-4" /></span><span className="flex-1"><span className="block text-sm">Vibration feedback</span><span className="text-[10px] text-slate-400">Used when dialing, on supported devices</span></span><span className={`h-5 w-9 rounded-full p-0.5 ${phoneSettings.vibration ? "bg-emerald-500" : "bg-slate-600"}`}><span className={`block h-4 w-4 rounded-full bg-white transition-transform ${phoneSettings.vibration ? "translate-x-4" : ""}`} /></span></button></div>
                  <Button variant="outline" className="w-full" onClick={async () => { await loadRequests(); if (role === "admin") await loadAdminStats(); toast.success("Phone data refreshed"); }}>Refresh account data</Button>
                  {user && <p className="px-1 text-xs text-slate-500">Signed in as {user.fullName} · {role}</p>}
                </div>
              </div>
            )}

            {view === "phoneBrowser" && (
              <div className="absolute inset-0 flex flex-col bg-slate-950 text-white">
                <div className="flex items-center border-b border-white/10 p-4"><button onClick={() => setView("home")} className="text-emerald-300" aria-label="Back to phone home"><ChevronLeft className="h-6 w-6" /></button><h2 className="flex-1 text-center text-sm font-semibold">Browser</h2><span className="w-6" /></div>
                <div className="flex-1 space-y-4 overflow-y-auto p-4">
                  <form onSubmit={(event) => { event.preventDefault(); openPhoneBrowser(); }} className="flex gap-2"><Input value={browserAddress} onChange={(event) => setBrowserAddress(event.target.value)} aria-label="Website address" placeholder="Website address" className="min-w-0 bg-slate-900 text-white" /><Button type="submit" size="icon" aria-label="Open website"><ExternalLink className="h-4 w-4" /></Button></form>
                  <p className="text-xs text-slate-400">Open Smart Waste pages</p>
                  {[["Home", "/"], ["Community", "/community"], ["Pickup schedule", "/schedule"], [role === "admin" ? "Admin dashboard" : "My dashboard", role === "admin" ? "/admin" : "/dashboard"]].map(([label, path]) => <button key={path} onClick={() => openPhoneBrowser(path)} className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-slate-900 p-3 text-left"><Compass className="h-4 w-4 text-emerald-300" /><span className="flex-1 text-sm">{label}</span><ExternalLink className="h-4 w-4 text-slate-500" /></button>)}
                </div>
              </div>
            )}

            {/* Generic Dialer */}
            {view === "dialer" && (
              <div className="absolute inset-0 bg-gray-900 flex flex-col">
                <div className="flex items-center p-4">
                  <button onClick={() => setView("home")} className="text-blue-400" aria-label="Back to phone home"><ChevronLeft className="w-6 h-6" /></button>
                  <div className="flex-1 text-center">
                    <h2 className="text-white font-semibold">Phone</h2>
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
                          openUssdScreen("menu", SCREEN_TEXTS.menu);
                        } else if (dialed === "*1234#") {
                          setView("voicecall");
                        } else if (/^\+?[0-9]{9,15}$/.test(dialed.replace(/[\s()-]/g, ""))) {
                          window.location.href = `tel:${dialed.replace(/[\s()-]/g, "")}`;
                        } else {
                          toast.error("Enter a phone number, *123#, or *1234#.");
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
                  <button onClick={() => setView("home")} className="text-blue-400" aria-label="Back to phone home"><ChevronLeft className="w-6 h-6" /></button>
                  <div className="flex-1 text-center">
                    <h2 className="text-white font-semibold">Voice Report</h2>
                  </div>
                  <div className="w-6" />
                </div>

                <div className="flex-1 flex flex-col items-center justify-center p-6">
                  <div className="text-center mb-8">
                    <div className="w-24 h-24 bg-amber-500 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
                      <Phone className="w-12 h-12 text-white" />
                    </div>
                    <h2 className="text-white text-xl font-bold">Voice report</h2>
                    <p className="text-gray-400 text-sm mt-2">Dictate or type a report and save it to your account.</p>
                  </div>

                  <div className="w-full space-y-3 rounded-xl border border-gray-700 bg-gray-800 p-4">
                    <Button type="button" className="w-full" disabled={isListening} onClick={startVoiceInput}><Mic className="mr-2 h-4 w-4" />{isListening ? "Listening…" : "Dictate report"}</Button>
                    <label className="block text-xs text-gray-300" htmlFor="voice-report-text">Report details</label>
                    <textarea id="voice-report-text" value={voiceTranscript} onChange={(event) => setVoiceTranscript(event.target.value)} maxLength={500} className="h-24 w-full resize-none rounded-lg border border-gray-700 bg-gray-900 p-3 text-sm text-white outline-none focus:border-emerald-500" placeholder="Describe the waste and where it is located." />
                    <label className="block text-xs text-gray-300" htmlFor="voice-report-type">Waste type</label>
                    <select id="voice-report-type" value={voiceWasteType || "Mixed"} onChange={(event) => setVoiceWasteType(event.target.value as WasteType)} className="h-10 w-full rounded-lg border border-gray-700 bg-gray-900 px-3 text-sm text-white">{Object.values(WASTE_MAP).map((type) => <option key={type} value={type}>{type}</option>)}</select>
                    <Button type="button" className="w-full" disabled={!voiceTranscript.trim()} onClick={async () => { const saved = await submitPhoneReport(`Voice report: ${voiceTranscript.trim()}`, voiceWasteType || "Mixed"); if (saved) { setVoiceTranscript(""); setView("citizenDashboard"); } }}>Submit voice report</Button>
                  </div>
                  <Button variant="outline" className="w-full" onClick={() => { setHistory([]); goTo("menu", SCREEN_TEXTS.menu); setView("ussd"); }}>Open USSD menu</Button>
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
                  <button onClick={() => setView("home")} className="text-blue-400" aria-label="Back to phone home"><ChevronLeft className="w-6 h-6" /></button>
                  <div className="flex-1 text-center">
                    <h2 className="text-white font-semibold">New Message</h2>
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
                      onClick={sendPhoneMessage}
                      disabled={!messageText.trim()}
                      className="flex-[2] bg-green-600 hover:bg-green-500 disabled:bg-gray-700 disabled:text-gray-500 text-white py-3 rounded-xl font-semibold transition-colors"
                    >
                      {messageRecipient.trim() === "*123#" ? "Open USSD dialer" : "Open Messages"}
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
                  <button onClick={() => setView("home")} className="text-white" aria-label="Back to phone home"><ChevronLeft className="w-6 h-6" /></button>
                  <div className="flex-1 text-center">
                    <h2 className="text-white font-semibold">Waste Photo Report</h2>
                  </div>
                  <div className="w-6" />
                </div>

                <div className="flex-1 p-4 flex flex-col">
                  <input ref={photoInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(event) => selectPhoto(event.target.files?.[0])} />
                  <input ref={photoGalleryInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => selectPhoto(event.target.files?.[0])} />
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
                          onClick={() => setPhotoPreview((current) => { if (current?.startsWith("blob:")) URL.revokeObjectURL(current); return null; })}
                          aria-label="Remove photo"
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
                      onClick={() => photoInputRef.current?.click()}
                      className="bg-gray-800 hover:bg-gray-700 text-white py-3 rounded-xl font-medium transition-colors flex items-center justify-center gap-2"
                    >
                      <Camera className="w-5 h-5" /> Camera
                    </button>
                    <button
                      onClick={() => photoGalleryInputRef.current?.click()}
                      className="bg-gray-800 hover:bg-gray-700 text-white py-3 rounded-xl font-medium transition-colors flex items-center justify-center gap-2"
                    >
                      <ImageIcon className="w-5 h-5" /> Gallery
                    </button>
                  </div>

                  {/* Description */}
                  <label className="mb-1 text-xs text-gray-400" htmlFor="photo-waste-type">Waste type</label>
                  <select id="photo-waste-type" value={photoWasteType} onChange={(event) => setPhotoWasteType(event.target.value as WasteType)} className="mb-3 h-10 rounded-lg border border-gray-800 bg-gray-900 px-3 text-sm text-white">{Object.values(WASTE_MAP).map((type) => <option key={type} value={type}>{type}</option>)}</select>
                  <div className="mb-4">
                    <label className="text-gray-400 text-xs mb-1 block" htmlFor="photo-report-description">Location and details</label>
                    <textarea
                      id="photo-report-description"
                      value={photoDescription}
                      onChange={(e) => setPhotoDescription(e.target.value)}
                      className="w-full h-20 bg-gray-900 text-white rounded-lg px-3 py-2 text-sm border border-gray-800 focus:border-green-500 outline-none resize-none"
                      placeholder="Describe where the waste is located..."
                    />
                    <p className="mt-1 text-[10px] text-gray-500">Your image stays on this device; report details are saved to your account.</p>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-3">
                    <button
                      onClick={() => {
                        setPhotoPreview((current) => { if (current?.startsWith("blob:")) URL.revokeObjectURL(current); return null; });
                        setPhotoDescription("");
                        setView("home");
                      }}
                      className="flex-1 bg-gray-800 hover:bg-gray-700 text-white py-3 rounded-xl font-medium transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => void submitPhotoReport()}
                      disabled={!photoPreview || photoSubmitting}
                      className="flex-[2] bg-green-600 hover:bg-green-500 disabled:bg-gray-800 disabled:text-gray-600 text-white py-3 rounded-xl font-semibold transition-colors"
                    >
                      {photoSubmitting ? "Saving…" : "Save report"}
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
                  <button onClick={() => setView("home")} className="text-green-300" aria-label="Back to phone home"><ChevronLeft className="w-5 h-5" /></button>
                  <div className="flex-1 text-center">
                    <h2 className="text-green-100 text-xs font-semibold">USSD *123#</h2>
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

            {view !== "home" && <button onClick={() => setView("home")} aria-label="Go to phone home screen" title="Phone home" className={`absolute bottom-0 left-1/2 z-40 flex h-8 w-32 -translate-x-1/2 items-center justify-center`}><span className={`h-1 w-24 rounded-full ${view === "ussd" ? "bg-green-100/70" : "bg-white/70"}`} /></button>}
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
