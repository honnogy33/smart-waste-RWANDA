import { useMemo, useState, useEffect } from "react";
import { Layout } from "@/components/Layout";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Check } from "lucide-react";
import { useAppStore, RWANDA_LOCATIONS, WasteType } from "@/store/useAppStore";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import {
  CalendarIcon, CheckCircle2, MapPin, Recycle, Send, Trash2, Leaf, Cpu, FileText, GlassWater,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { RequestStatusTracker } from "@/components/RequestStatusTracker";

const wasteTypes: { v: WasteType; icon: any; color: string }[] = [
  { v: "Plastic", icon: Recycle, color: "bg-blue-500/10 text-blue-700" },
  { v: "Organic", icon: Leaf, color: "bg-emerald-500/10 text-emerald-700" },
  { v: "Mixed", icon: Trash2, color: "bg-amber-500/10 text-amber-700" },
  { v: "E-Waste", icon: Cpu, color: "bg-purple-500/10 text-purple-700" },
  { v: "Paper", icon: FileText, color: "bg-orange-500/10 text-orange-700" },
  { v: "Glass", icon: GlassWater, color: "bg-cyan-500/10 text-cyan-700" },
];

const slots = ["Morning (8:00 - 12:00)", "Afternoon (13:00 - 17:00)"] as const;

const Report = () => {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const addRequest = useAppStore((s) => s.addRequest);
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    fullName: user?.fullName ?? "",
    phone: user?.phone ?? "",
    province: user?.province ?? "",
    district: user?.district ?? "",
    sector: user?.sector ?? "",
    cell: user?.cell ?? "",
    village: user?.village ?? "",
    houseNumber: user?.houseNumber ?? "",
    description: "",
  });
  const [types, setTypes] = useState<WasteType[]>([]);
  const [date, setDate] = useState<Date | undefined>();
  const [slot, setSlot] = useState<string>("");

  useEffect(() => {
    if (!submitted) return;
    const timer = setTimeout(() => navigate("/dashboard"), 5000);
    return () => clearTimeout(timer);
  }, [submitted, navigate]);

  const set = (k: string, v: string) =>
    setForm((f) => ({
      ...f,
      [k]: v,
      ...(k === "province" ? { district: "", sector: "" } : k === "district" ? { sector: "" } : {}),
    }));

  const districts = useMemo(() => (form.province ? Object.keys(RWANDA_LOCATIONS[form.province] ?? {}) : []), [form.province]);
  const sectors = useMemo(() => (form.district ? RWANDA_LOCATIONS[form.province]?.[form.district] ?? [] : []), [form.province, form.district]);

  const toggleType = (t: WasteType) =>
    setTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName || !form.phone || !form.province || !form.district || !form.sector) {
      toast.error("Please fill in your contact and location details.");
      return;
    }
    if (types.length === 0) {
      toast.error("Select at least one waste type.");
      return;
    }
    setSubmitting(true);
    try {
      const req = await addRequest({
        userId: user?.id ?? "guest",
        fullName: form.fullName,
        phone: form.phone,
        province: form.province,
        district: form.district,
        sector: form.sector,
        cell: form.cell,
        village: form.village,
        houseNumber: form.houseNumber,
        wasteTypes: types,
        description: form.description,
        scheduledDate: date?.toISOString(),
        timeSlot: slot as any,
      });
      if (!req) {
        toast.error("Something went wrong. Please try again.");
        return;
      }
      setSubmitted(req.id);
      toast.success("Request submitted successfully! You can track it in your dashboard.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <Layout>
        <section className="container py-20 max-w-2xl">
          <Card className="p-10 text-center shadow-elegant border-border/60 gradient-card animate-scale-in">
            <div className="h-16 w-16 mx-auto rounded-full gradient-eco grid place-items-center shadow-glow">
              <CheckCircle2 className="h-9 w-9 text-primary-foreground" />
            </div>
            <h2 className="font-display text-3xl font-bold mt-5">Request Submitted!</h2>
            <p className="text-muted-foreground mt-2">
              Your waste pickup request has been received. A collector will be assigned shortly.
            </p>
            <div className="mt-6 inline-block rounded-2xl border border-dashed border-primary/40 bg-accent px-6 py-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Request ID</p>
              <p className="text-2xl font-display font-bold text-gradient">{submitted}</p>
            </div>
            <p className="text-sm text-muted-foreground mt-4">
              Redirecting to dashboard in 5 seconds...
            </p>
            <div className="flex gap-3 justify-center mt-6">
              <Button onClick={() => navigate("/dashboard")} className="gradient-eco border-0">View Dashboard</Button>
              <Button variant="outline" onClick={() => { setSubmitted(null); setTypes([]); setDate(undefined); setSlot(""); }}>
                New Request
              </Button>
            </div>
          </Card>

          <div className="mt-8">
            <RequestStatusTracker highlightId={submitted} title="Live Status Tracker" />
          </div>
        </section>
      </Layout>
    );
  }

  return (
    <Layout>
      <section className="container py-10 md:py-14">
        <div className="max-w-3xl mx-auto mb-8 text-center">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent text-accent-foreground text-xs font-semibold">
            <Recycle className="h-3.5 w-3.5" /> Report & Schedule
          </span>
          <h1 className="font-display text-3xl md:text-4xl font-bold mt-3">
            Request a <span className="text-gradient">Waste Pickup</span>
          </h1>
          <p className="text-muted-foreground mt-2">
            Tell us what you have, where you are, and when you'd like us to come.
          </p>
        </div>

        <form onSubmit={onSubmit} className="grid lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 p-6 md:p-8 shadow-soft border-border/60 gradient-card space-y-6">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label>Full Name *</Label>
                <Input value={form.fullName} onChange={(e) => set("fullName", e.target.value)} placeholder="Your name" />
              </div>
              <div>
                <Label>Phone Number *</Label>
                <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+250 7XX XXX XXX" />
              </div>
            </div>

            <div>
              <Label className="flex items-center gap-2"><MapPin className="h-4 w-4 text-primary" /> Location</Label>
              <div className="grid sm:grid-cols-3 gap-3 mt-2">
                <Select value={form.province || undefined} onValueChange={(v) => set("province", v)}>
                  <SelectTrigger><SelectValue placeholder="Province" /></SelectTrigger>
                  <SelectContent>{Object.keys(RWANDA_LOCATIONS).map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={form.district || undefined} onValueChange={(v) => set("district", v)} disabled={!form.province}>
                  <SelectTrigger><SelectValue placeholder="District" /></SelectTrigger>
                  <SelectContent>{districts.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={form.sector || undefined} onValueChange={(v) => set("sector", v)} disabled={!form.district}>
                  <SelectTrigger><SelectValue placeholder="Sector" /></SelectTrigger>
                  <SelectContent>{sectors.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid sm:grid-cols-3 gap-3 mt-3">
                <Input value={form.cell} onChange={(e) => set("cell", e.target.value)} placeholder="Cell" />
                <Input value={form.village} onChange={(e) => set("village", e.target.value)} placeholder="Village" />
                <Input value={form.houseNumber} onChange={(e) => set("houseNumber", e.target.value)} placeholder="Street / house" />
              </div>
            </div>

            <div>
              <Label>Waste Type * <span className="text-xs text-muted-foreground font-normal">(select all that apply)</span></Label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-2">
                {wasteTypes.map((w) => {
                  const active = types.includes(w.v);
                  return (
                    <button
                      type="button"
                      key={w.v}
                      onClick={() => toggleType(w.v)}
                      className={cn(
                        "flex items-center gap-3 p-3 rounded-xl border-2 transition-smooth text-left",
                        active
                          ? "border-primary bg-accent shadow-soft"
                          : "border-border hover:border-primary/40 hover:bg-accent/50"
                      )}
                    >
                      <span className={cn("h-9 w-9 rounded-lg grid place-items-center", w.color)}>
                        <w.icon className="h-4 w-4" />
                      </span>
                      <span className="font-medium text-sm">{w.v}</span>
                      <span className={cn("ml-auto h-4 w-4 rounded-sm border border-primary flex items-center justify-center", active && "bg-primary text-primary-foreground")}>
                        {active && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <Label>Description</Label>
              <Textarea
                rows={3}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="Any extra details about the waste or location..."
              />
            </div>
          </Card>

          <Card className="p-6 md:p-8 shadow-soft border-border/60 gradient-card space-y-5 h-fit">
            <div>
              <Label className="flex items-center gap-2"><CalendarIcon className="h-4 w-4 text-primary" /> Pickup Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-full justify-start mt-2 font-normal", !date && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {date ? format(date, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={setDate}
                    disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))}
                    initialFocus
                    className="p-3 pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div>
              <Label>Time Slot</Label>
              <div className="grid grid-cols-1 gap-2 mt-2">
                {slots.map((s) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => setSlot(s)}
                    className={cn(
                      "px-4 py-3 rounded-xl border-2 text-sm font-medium transition-smooth text-left",
                      slot === s
                        ? "border-primary bg-accent text-accent-foreground"
                        : "border-border hover:border-primary/40"
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <Button type="submit" size="lg" disabled={submitting} className="w-full gradient-eco border-0 shadow-soft">
              <Send className="mr-2 h-4 w-4" /> {submitting ? "Submitting..." : "Submit Request"}
            </Button>
            <p className="text-xs text-muted-foreground text-center">
              You'll receive an SMS-style notification confirming your pickup.
            </p>
          </Card>
        </form>

        <div className="mt-10">
          <RequestStatusTracker title="Live Status Tracker" />
        </div>
      </section>
    </Layout>
  );
};

export default Report;
