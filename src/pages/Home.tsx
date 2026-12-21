import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  ArrowRight, Recycle, Truck, Sparkles,
  ShieldCheck, BarChart3, Bell, Leaf, Users, Award, CheckCircle2,
} from "lucide-react";
import heroImg from "@/assets/hero-eco.jpg";
import { Layout } from "@/components/Layout";

const features = [
  { icon: Truck, title: "Request Pickup", desc: "Schedule waste pickups from your home in seconds." },
  { icon: Bell, title: "Real-time Updates", desc: "Get notified when collectors are on the way." },
  { icon: BarChart3, title: "National Insights", desc: "Live dashboards from Province → Village level." },
  { icon: ShieldCheck, title: "Government Owned", desc: "Secure, transparent, and citizen-first." },
];

const stats = [
  { value: "30", suffix: "+", label: "Districts Connected" },
  { value: "98", suffix: "%", label: "On-time Pickups" },
  { value: "120K", suffix: "+", label: "Citizens Served" },
  { value: "1.2M", suffix: "kg", label: "Waste Collected" },
];

const Home = () => {
  return (
    <Layout>
      {/* HERO */}
      <section className="relative isolate flex min-h-[620px] items-center overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-20 bg-cover bg-center"
          style={{ backgroundImage: `url(${heroImg})` }}
        />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950/85 via-emerald-950/70 to-slate-950/35" />
        <div className="container relative z-10 grid gap-12 py-16 md:py-24 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div className="max-w-3xl space-y-6 text-white animate-fade-in">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur text-xs font-semibold">
              <Leaf className="h-3.5 w-3.5" /> National Digital Transformation
            </span>
            <h1 className="font-display text-4xl md:text-6xl font-extrabold leading-tight">
              Keep Rwanda <br />
              <span className="bg-gradient-to-r from-white to-emerald-100 bg-clip-text text-transparent">
                Clean & Smart
              </span>
            </h1>
            <p className="text-lg text-white/90 max-w-xl">
              A unified national platform connecting citizens, waste collectors and government
              authorities — for a cleaner, healthier, and more sustainable Rwanda.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button asChild size="lg" className="bg-white text-primary hover:bg-white/90 shadow-elegant">
                <Link to="/report"><Recycle className="mr-2 h-5 w-5" /> Report Waste</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="bg-white/10 border-white/40 text-white hover:bg-white/20">
                <Link to="/schedule"><Truck className="mr-2 h-5 w-5" /> Schedule Pickup</Link>
              </Button>
              <Button asChild size="lg" variant="ghost" className="text-white hover:bg-white/15">
                <Link to="/dashboard">Check Status <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
            </div>
          </div>

          <div className="hidden lg:block animate-scale-in">
            <div className="glass rounded-xl border-white/30 bg-slate-950/35 p-6 text-white shadow-elegant">
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-lg bg-emerald-400/20">
                  <CheckCircle2 className="h-6 w-6 text-emerald-200" />
                </div>
                <div>
                  <p className="text-sm text-white/70">Collection network</p>
                  <p className="font-semibold">Connected across Rwanda</p>
                </div>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/20 pt-5">
                <div>
                  <p className="text-2xl font-bold">30+</p>
                  <p className="text-xs text-white/70">Districts connected</p>
                </div>
                <div>
                  <p className="text-2xl font-bold">98%</p>
                  <p className="text-xs text-white/70">On-time pickups</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* STATS */}
      <section className="container -mt-10 relative z-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {stats.map((s) => (
            <Card key={s.label} className="p-6 text-center shadow-soft border-border/60 gradient-card">
              <div className="text-3xl md:text-4xl font-display font-bold text-gradient">
                {s.value}<span>{s.suffix}</span>
              </div>
              <div className="text-sm text-muted-foreground mt-1">{s.label}</div>
            </Card>
          ))}
        </div>
      </section>

      {/* FEATURES */}
      <section className="container py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl md:text-4xl font-display font-bold">A smarter way to manage waste</h2>
          <p className="text-muted-foreground mt-3">
            One platform for citizens, collectors and government — built for scale and transparency.
          </p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {features.map((f) => (
            <Card key={f.title} className="p-6 hover:-translate-y-1 transition-smooth shadow-soft hover:shadow-elegant border-border/60 gradient-card group">
              <div className="h-12 w-12 rounded-2xl gradient-eco grid place-items-center shadow-soft mb-4 group-hover:scale-110 transition-smooth">
                <f.icon className="h-6 w-6 text-primary-foreground" />
              </div>
              <h3 className="font-semibold text-lg">{f.title}</h3>
              <p className="text-sm text-muted-foreground mt-1">{f.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="container py-12">
        <div className="rounded-3xl gradient-eco p-8 md:p-14 text-primary-foreground shadow-elegant relative overflow-hidden">
          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/15 blur-3xl" />
          <div className="absolute -left-10 -bottom-10 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
          <div className="relative grid md:grid-cols-3 gap-8">
            {[
              { n: "01", t: "Register & Verify", d: "Create your account with your National ID and home address." },
              { n: "02", t: "Request a Pickup", d: "Choose waste type, preferred day and time slot." },
              { n: "03", t: "Track & Earn", d: "Get notifications and earn eco-points for clean habits." },
            ].map((s) => (
              <div key={s.n}>
                <div className="text-5xl font-display font-extrabold opacity-30">{s.n}</div>
                <h3 className="text-xl font-semibold mt-2">{s.t}</h3>
                <p className="text-white/90 mt-1 text-sm">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* COMMUNITY */}
      <section className="container py-20 grid lg:grid-cols-2 gap-10 items-center">
        <Card className="p-8 shadow-soft border-border/60 gradient-card">
          <div className="flex items-center gap-2 mb-4">
            <Award className="h-5 w-5 text-primary" />
            <h3 className="font-display text-2xl font-bold">Cleanest Communities</h3>
          </div>
          <ul className="space-y-3">
            {[
              { name: "Kimironko, Gasabo", score: 98 },
              { name: "Muhoza, Musanze", score: 95 },
              { name: "Kamembe, Rusizi", score: 92 },
              { name: "Tumba, Huye", score: 89 },
            ].map((c, i) => (
              <li key={c.name} className="flex items-center gap-4">
                <span className="h-9 w-9 grid place-items-center rounded-xl bg-accent text-accent-foreground font-bold text-sm">
                  #{i + 1}
                </span>
                <div className="flex-1">
                  <div className="flex justify-between text-sm font-medium">
                    <span>{c.name}</span><span>{c.score}/100</span>
                  </div>
                  <div className="h-2 mt-1 rounded-full bg-muted overflow-hidden">
                    <div className="h-full gradient-eco" style={{ width: `${c.score}%` }} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-5">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent text-accent-foreground text-xs font-semibold">
            <Users className="h-3.5 w-3.5" /> Built for Every Citizen
          </span>
          <h2 className="font-display text-3xl md:text-4xl font-bold">
            Empowering communities <br /> from <span className="text-gradient">Province to Village</span>
          </h2>
          <p className="text-muted-foreground">
            Aligned with Rwanda's administrative structure, the platform brings precise location-based
            reporting and rewards good practices through our digital cleanliness score.
          </p>
          <div className="flex gap-3">
            <Button asChild size="lg" className="gradient-eco border-0">
              <Link to="/login"><Sparkles className="mr-2 h-4 w-4" /> Get Started</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/community"><Users className="mr-2 h-4 w-4" /> Community Stories</Link>
            </Button>
          </div>
        </div>
      </section>
    </Layout>
  );
};

export default Home;
