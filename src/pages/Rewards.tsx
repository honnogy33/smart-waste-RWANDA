import { Layout } from "@/components/Layout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Award, Gift, Leaf, MessageSquare, Sparkles, Trophy } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";

const tiers = [
  { name: "Sprout", min: 0, color: "from-emerald-300 to-emerald-500" },
  { name: "Green", min: 100, color: "from-emerald-500 to-teal-500" },
  { name: "Eco Hero", min: 500, color: "from-teal-500 to-sky-500" },
  { name: "Champion", min: 1000, color: "from-sky-500 to-indigo-500" },
];

const rewards = [
  { name: "Free Pickup", points: 100, icon: Gift },
  { name: "Compost Bin", points: 250, icon: Leaf },
  { name: "Eco T-Shirt", points: 400, icon: Sparkles },
  { name: "Solar Lamp", points: 800, icon: Trophy },
];

const communities = [
  { name: "Kimironko, Gasabo", score: 98 },
  { name: "Muhoza, Musanze", score: 95 },
  { name: "Kamembe, Rusizi", score: 92 },
  { name: "Tumba, Huye", score: 89 },
  { name: "Niboye, Kicukiro", score: 87 },
];

const Rewards = () => {
  const { user, notifications } = useAppStore();
  const points = user?.ecoPoints ?? 120;
  const currentTier = [...tiers].reverse().find((t) => points >= t.min)!;
  const next = tiers.find((t) => t.min > points);
  const progress = next ? Math.min(100, (points / next.min) * 100) : 100;

  return (
    <Layout>
      <section className="container py-10">
        <div className="grid lg:grid-cols-3 gap-6">
          {/* POINTS HERO */}
          <Card className="lg:col-span-2 p-8 shadow-elegant border-border/60 gradient-eco text-primary-foreground relative overflow-hidden">
            <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/15 blur-3xl" />
            <Award className="h-8 w-8 opacity-90" />
            <p className="mt-3 text-sm uppercase tracking-wider opacity-90">Your Eco Points</p>
            <p className="font-display text-6xl font-extrabold mt-1">{points}</p>
            <p className="mt-2">Tier: <span className="font-semibold">{currentTier.name}</span></p>
            <div className="mt-5 h-2 rounded-full bg-white/25 overflow-hidden">
              <div className="h-full bg-white" style={{ width: `${progress}%` }} />
            </div>
            <p className="text-xs mt-2 opacity-90">
              {next ? `${next.min - points} pts to ${next.name}` : "You've reached the top tier 🏆"}
            </p>
          </Card>

          <Card className="p-6 shadow-soft border-border/60 gradient-card">
            <h3 className="font-display text-lg font-semibold flex items-center gap-2"><MessageSquare className="h-4 w-4 text-primary" /> SMS Notifications</h3>
            <div className="mt-4 space-y-3">
              {notifications.slice(0, 3).map((n) => (
                <div key={n.id} className="relative max-w-[90%] p-3 rounded-2xl rounded-bl-sm bg-accent text-accent-foreground text-sm shadow-soft">
                  <p className="font-semibold text-xs text-primary">{n.title}</p>
                  <p className="mt-1">{n.message}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="grid lg:grid-cols-2 gap-6 mt-6">
          <Card className="p-6 shadow-soft border-border/60 gradient-card">
            <h3 className="font-display text-lg font-semibold mb-4 flex items-center gap-2"><Gift className="h-4 w-4 text-primary" /> Redeem Rewards</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              {rewards.map((r) => (
                <div key={r.name} className="p-4 rounded-2xl border border-border bg-card flex items-center gap-3 hover:shadow-soft transition-smooth">
                  <span className="h-11 w-11 rounded-xl gradient-eco grid place-items-center">
                    <r.icon className="h-5 w-5 text-primary-foreground" />
                  </span>
                  <div className="flex-1">
                    <p className="font-semibold text-sm">{r.name}</p>
                    <p className="text-xs text-muted-foreground">{r.points} points</p>
                  </div>
                  <Badge variant={points >= r.points ? "default" : "outline"}>
                    {points >= r.points ? "Available" : "Locked"}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6 shadow-soft border-border/60 gradient-card">
            <h3 className="font-display text-lg font-semibold mb-4 flex items-center gap-2"><Trophy className="h-4 w-4 text-primary" /> Cleanest Communities</h3>
            <ul className="space-y-3">
              {communities.map((c, i) => (
                <li key={c.name} className="flex items-center gap-4">
                  <span className="h-9 w-9 grid place-items-center rounded-xl bg-accent text-accent-foreground font-bold text-sm">#{i + 1}</span>
                  <div className="flex-1">
                    <div className="flex justify-between text-sm font-medium"><span>{c.name}</span><span>{c.score}</span></div>
                    <div className="h-2 mt-1 rounded-full bg-muted overflow-hidden">
                      <div className="h-full gradient-eco" style={{ width: `${c.score}%` }} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </section>
    </Layout>
  );
};

export default Rewards;
