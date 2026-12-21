import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RWANDA_LOCATIONS, nationalIdToEmail, useAppStore } from "@/store/useAppStore";
import { Layout } from "@/components/Layout";
import { LogIn, Recycle, ShieldCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { getLocalLocationOptions, getLocalRegistrationChallenge, registerLocalCitizen, signInLocalAdmin, signInLocalCitizen } from "@/lib/localAdminAuth";

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const setLocalSession = useAppStore((state) => state.setLocalSession);
  const redirectTo = (location.state as any)?.from ?? "/dashboard";

  // Sign in
  const [signIn, setSignIn] = useState({ nationalId: "", password: "" });
  const [signInLoading, setSignInLoading] = useState(false);

  // Register
  const [reg, setReg] = useState({
    fullName: "",
    nationalId: "",
    phone: "",
    email: "",
    password: "",
    confirm: "",
    province: "",
    district: "",
    sector: "",
    cell: "",
    village: "",
    houseNumber: "",
    requestedRole: "citizen" as "citizen" | "company",
  });
  const [regLoading, setRegLoading] = useState(false);
  const [cells, setCells] = useState<string[]>([]);
  const [villages, setVillages] = useState<string[]>([]);
  const [challenge, setChallenge] = useState({ challengeId: "", question: "" });
  const [humanAnswer, setHumanAnswer] = useState("");

  const setReg_ = (k: string, v: string) =>
    setReg((f) => ({
      ...f,
      [k]: v,
      ...(k === "province" ? { district: "", sector: "", cell: "", village: "" }
        : k === "district" ? { sector: "", cell: "", village: "" }
          : k === "sector" ? { cell: "", village: "" }
            : k === "cell" ? { village: "" }
              : {}),
    }));

  const districts = reg.province ? Object.keys(RWANDA_LOCATIONS[reg.province] ?? {}) : [];
  const sectors = reg.district ? RWANDA_LOCATIONS[reg.province]?.[reg.district] ?? [] : [];

  useEffect(() => {
    if (!reg.province || !reg.district || !reg.sector) {
      setCells([]);
      return;
    }
    let cancelled = false;
    getLocalLocationOptions({ level: "cells", province: reg.province, district: reg.district, sector: reg.sector })
      .then((options) => { if (!cancelled) setCells(options); })
      .catch(() => { if (!cancelled) setCells([]); });
    return () => { cancelled = true; };
  }, [reg.province, reg.district, reg.sector]);

  useEffect(() => {
    if (!reg.province || !reg.district || !reg.sector || !reg.cell) {
      setVillages([]);
      return;
    }
    let cancelled = false;
    getLocalLocationOptions({ level: "villages", province: reg.province, district: reg.district, sector: reg.sector, cell: reg.cell })
      .then((options) => { if (!cancelled) setVillages(options); })
      .catch(() => { if (!cancelled) setVillages([]); });
    return () => { cancelled = true; };
  }, [reg.province, reg.district, reg.sector, reg.cell]);

  const loadHumanChallenge = async () => {
    setHumanAnswer("");
    try {
      setChallenge(await getLocalRegistrationChallenge());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Human verification is unavailable.");
    }
  };

  const onSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signIn.nationalId || !signIn.password) {
      toast.error("Enter your National ID or admin username and password");
      return;
    }
    setSignInLoading(true);
    const identifier = signIn.nationalId.trim();
    const isAdminLogin = identifier.toLowerCase() === "smartwaste2026";
    if (isAdminLogin) {
      try {
        const admin = await signInLocalAdmin(identifier, signIn.password);
        setLocalSession(admin);
        toast.success("Administrator signed in");
        navigate("/admin", { replace: true });
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Admin sign-in failed.");
      } finally {
        setSignInLoading(false);
      }
      return;
    }
    try {
      const citizen = await signInLocalCitizen(identifier, signIn.password);
      setLocalSession(citizen);
      toast.success("Welcome back");
      navigate(redirectTo, { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Sign-in failed.");
    } finally {
      setSignInLoading(false);
    }
  };

  const onRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reg.fullName || !reg.nationalId || !reg.phone || !reg.password || !reg.province || !reg.district || !reg.sector || !reg.cell || !reg.village) {
      toast.error("Please fill all required fields");
      return;
    }
    if (reg.password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    if (reg.password !== reg.confirm) {
      toast.error("Passwords do not match");
      return;
    }
    if (!challenge.challengeId || !humanAnswer.trim()) {
      toast.error("Complete the human verification question.");
      return;
    }
    setRegLoading(true);
    try {
      const account = await registerLocalCitizen({
        fullName: reg.fullName,
        nationalId: reg.nationalId,
        phone: reg.phone,
        email: reg.email,
        password: reg.password,
        province: reg.province,
        district: reg.district,
        sector: reg.sector,
        cell: reg.cell,
        village: reg.village,
        houseNumber: reg.houseNumber,
        requestedRole: reg.requestedRole,
        challengeId: challenge.challengeId,
        humanAnswer: humanAnswer.trim(),
        website: new FormData(e.currentTarget).get("website")?.toString() ?? "",
      });
      setLocalSession(account);
      toast.success("Account created. Welcome to Smart Waste Rwanda.");
      navigate(redirectTo, { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Account registration failed.");
      await loadHumanChallenge();
    } finally {
      setRegLoading(false);
    }
  };

  return (
    <Layout>
      <section className="container py-10 md:py-16 grid lg:grid-cols-5 gap-8 items-start">
        <div className="lg:col-span-2 space-y-5">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent text-accent-foreground text-xs font-semibold">
            <ShieldCheck className="h-3.5 w-3.5" /> Citizen Portal
          </span>
          <h1 className="font-display text-3xl md:text-4xl font-bold">
            Access <span className="text-gradient">Smart Waste Rwanda</span>
          </h1>
          <p className="text-muted-foreground">
            Citizens and administrators use this shared sign-in. Your account role opens the appropriate dashboard.
            New citizens can register in under a minute.
          </p>
          <Card className="p-5 gradient-card border-border/60 shadow-soft">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl gradient-eco grid place-items-center">
                <Recycle className="h-5 w-5 text-primary-foreground" />
              </div>
              <div>
                <p className="font-semibold">Government-grade security</p>
                <p className="text-sm text-muted-foreground">
                  Passwords are salted and hashed on the server; report access is limited by account role.
                </p>
              </div>
            </div>
          </Card>
        </div>

        <Card className="lg:col-span-3 p-6 md:p-8 shadow-elegant border-border/60 gradient-card animate-fade-in">
          <Tabs defaultValue="signin" onValueChange={(value) => { if (value === "register") void loadHumanChallenge(); }} className="w-full">
            <TabsList className="grid grid-cols-2 mb-6">
              <TabsTrigger value="signin"><LogIn className="h-4 w-4 mr-2" /> Sign In</TabsTrigger>
              <TabsTrigger value="register"><UserPlus className="h-4 w-4 mr-2" /> Register</TabsTrigger>
            </TabsList>

            <TabsContent value="signin">
              <h2 className="font-display text-xl font-bold mb-1">Sign in to your account</h2>
              <p className="text-sm text-muted-foreground mb-6">Use your National ID, phone, or admin username and password.</p>
              <form onSubmit={onSignIn} className="space-y-4">
                <div>
                  <Label>National ID, phone, or admin username *</Label>
                  <Input
                    autoComplete="username"
                    value={signIn.nationalId}
                    onChange={(e) => setSignIn((s) => ({ ...s, nationalId: e.target.value }))}
                    placeholder="National ID, phone, or admin username"
                  />
                </div>
                <div>
                  <Label>Password *</Label>
                  <Input
                    type="password"
                    autoComplete="current-password"
                    value={signIn.password}
                    onChange={(e) => setSignIn((s) => ({ ...s, password: e.target.value }))}
                    placeholder="Your password"
                  />
                </div>
                <Button type="submit" size="lg" disabled={signInLoading} className="w-full gradient-eco border-0 shadow-soft">
                  <LogIn className="mr-2 h-4 w-4" /> {signInLoading ? "Signing in…" : "Sign In"}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="register">
              <h2 className="font-display text-xl font-bold mb-1">Create your citizen account</h2>
              <p className="text-sm text-muted-foreground mb-6">
                Register with your National ID and address to start using the service.
              </p>
              <form onSubmit={onRegister} className="relative grid sm:grid-cols-2 gap-4">
                <div className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
                  <Label htmlFor="registration-website">Website</Label>
                  <Input id="registration-website" name="website" autoComplete="off" tabIndex={-1} />
                </div>
                <div className="sm:col-span-2">
                  <Label>Full Name *</Label>
                  <Input value={reg.fullName} onChange={(e) => setReg_("fullName", e.target.value)} placeholder="e.g. Aline Uwase" />
                </div>
                <div>
                  <Label>National ID *</Label>
                  <Input value={reg.nationalId} onChange={(e) => setReg_("nationalId", e.target.value)} placeholder="1 1990 8 ..." />
                </div>
                <div>
                  <Label>Phone Number *</Label>
                  <Input value={reg.phone} onChange={(e) => setReg_("phone", e.target.value)} placeholder="+250 7XX XXX XXX" />
                </div>
                <div className="sm:col-span-2">
                  <Label>Email (optional)</Label>
                  <Input type="email" value={reg.email} onChange={(e) => setReg_("email", e.target.value)} placeholder="you@example.rw" />
                </div>
                <div>
                  <Label>Password * <span className="text-xs text-muted-foreground font-normal">(min 8 chars)</span></Label>
                  <Input type="password" autoComplete="new-password" value={reg.password} onChange={(e) => setReg_("password", e.target.value)} />
                </div>
                <div>
                  <Label>Confirm Password *</Label>
                  <Input type="password" autoComplete="new-password" value={reg.confirm} onChange={(e) => setReg_("confirm", e.target.value)} />
                </div>

                <div>
                  <Label>Province *</Label>
                  <Select value={reg.province} onValueChange={(v) => setReg_("province", v)}>
                    <SelectTrigger><SelectValue placeholder="Select province" /></SelectTrigger>
                    <SelectContent>
                      {Object.keys(RWANDA_LOCATIONS).map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>District *</Label>
                  <Select value={reg.district} onValueChange={(v) => setReg_("district", v)} disabled={!reg.province}>
                    <SelectTrigger><SelectValue placeholder="Select district" /></SelectTrigger>
                    <SelectContent>
                      {districts.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Sector *</Label>
                  <Select value={reg.sector} onValueChange={(v) => setReg_("sector", v)} disabled={!reg.district}>
                    <SelectTrigger><SelectValue placeholder="Select sector" /></SelectTrigger>
                    <SelectContent>
                      {sectors.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Cell *</Label>
                  <Select value={reg.cell} onValueChange={(v) => setReg_("cell", v)} disabled={!reg.sector || cells.length === 0}>
                    <SelectTrigger><SelectValue placeholder={reg.sector ? "Select cell" : "Select sector first"} /></SelectTrigger>
                    <SelectContent>
                      {cells.map((cell) => <SelectItem key={cell} value={cell}>{cell}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Village *</Label>
                  <Select value={reg.village} onValueChange={(v) => setReg_("village", v)} disabled={!reg.cell || villages.length === 0}>
                    <SelectTrigger><SelectValue placeholder={reg.cell ? "Select village" : "Select cell first"} /></SelectTrigger>
                    <SelectContent>
                      {villages.map((village) => <SelectItem key={village} value={village}>{village}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>House Number</Label>
                  <Input value={reg.houseNumber} onChange={(e) => setReg_("houseNumber", e.target.value)} placeholder="e.g. KG 123 St" />
                </div>

                <div className="sm:col-span-2">
                  <Label>Account type</Label>
                  <Select value={reg.requestedRole} onValueChange={(v) => setReg_("requestedRole", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="citizen">Citizen — request waste pickups</SelectItem>
                      <SelectItem value="company">Waste Collection Company</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="sm:col-span-2">
                  <Label htmlFor="human-answer">Human verification: {challenge.question || "Loading verification question…"} *</Label>
                  <Input id="human-answer" inputMode="numeric" value={humanAnswer} onChange={(e) => setHumanAnswer(e.target.value)} placeholder="Answer" />
                </div>

                <div className="sm:col-span-2 flex items-center justify-between gap-3 pt-2">
                  <p className="text-xs text-muted-foreground">By continuing you agree to our terms and privacy policy.</p>
                  <Button type="submit" size="lg" disabled={regLoading} className="gradient-eco border-0 shadow-soft">
                    <UserPlus className="mr-2 h-4 w-4" /> {regLoading ? "Creating…" : "Register"}
                  </Button>
                </div>
              </form>
            </TabsContent>
          </Tabs>
        </Card>
      </section>
    </Layout>
  );
};

export default Login;
