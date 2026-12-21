import { useState } from "react";
import { Layout } from "@/components/Layout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAppStore, RequestStatus } from "@/store/useAppStore";
import { Bell, Calendar, CheckCircle2, Clock, MapPin, Recycle, Smartphone, Sparkles, Truck } from "lucide-react";
import { format } from "date-fns";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { PaymentDialog } from "@/components/PaymentDialog";

const statusStyles: Record<RequestStatus, string> = {
  Pending: "bg-amber-100 text-amber-800 border-amber-200",
  Scheduled: "bg-blue-100 text-blue-800 border-blue-200",
  "In Progress": "bg-purple-100 text-purple-800 border-purple-200",
  Completed: "bg-emerald-100 text-emerald-800 border-emerald-200",
  Rejected: "bg-rose-100 text-rose-800 border-rose-200",
};

const Dashboard = () => {
  const { user, requests, notifications } = useAppStore();
  const [payFor, setPayFor] = useState<string | undefined>();
  const stats = [
    { label: "Total Requests", value: requests.length, icon: Recycle },
    { label: "Scheduled", value: requests.filter((r) => r.status === "Scheduled").length, icon: Calendar },
    { label: "Completed", value: requests.filter((r) => r.status === "Completed").length, icon: CheckCircle2 },
    { label: "Eco Points", value: user?.ecoPoints ?? 120, icon: Sparkles },
  ];

  return (
    <Layout>
      <section className="container py-10">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h1 className="font-display text-3xl md:text-4xl font-bold">
              Welcome back{user ? `, ${user.fullName.split(" ")[0]}` : ""} 👋
            </h1>
            <p className="text-muted-foreground mt-1">Here's an overview of your waste management activity.</p>
          </div>
          <div className="flex gap-3">
            <Button asChild variant="outline"><Link to="/schedule">Schedule Pickup</Link></Button>
            <Button asChild className="gradient-eco border-0"><Link to="/report">New Request</Link></Button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {stats.map((s) => (
            <Card key={s.label} className="p-5 shadow-soft border-border/60 gradient-card">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">{s.label}</p>
                <span className="h-9 w-9 rounded-xl gradient-eco grid place-items-center">
                  <s.icon className="h-4 w-4 text-primary-foreground" />
                </span>
              </div>
              <p className="font-display text-3xl font-bold mt-2">{s.value}</p>
            </Card>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 p-6 shadow-soft border-border/60 gradient-card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-semibold">Your Requests</h3>
              <Badge variant="secondary">{requests.length}</Badge>
            </div>
            <div className="space-y-3">
              {requests.map((r) => (
                <div key={r.id} className="p-4 rounded-2xl border border-border bg-card hover:shadow-soft transition-smooth">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold">{r.id}</span>
                        <span className={cn("text-xs px-2 py-0.5 rounded-full border", statusStyles[r.status])}>{r.status}</span>
                      </div>
                      <div className="text-sm text-muted-foreground mt-1 flex flex-wrap gap-x-4 gap-y-1">
                        <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {[r.province, r.district, r.sector, r.cell, r.village, r.houseNumber].filter(Boolean).join(", ")}</span>
                        {r.scheduledDate && (
                          <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {format(new Date(r.scheduledDate), "PPP")}</span>
                        )}
                        {r.timeSlot && <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {r.timeSlot}</span>}
                      </div>
                      <div className="flex flex-wrap gap-1 mt-2">
                        {r.wasteTypes.map((t) => <Badge key={t} variant="outline">{t}</Badge>)}
                      </div>
                      {r.description && <p className="mt-2 text-sm text-muted-foreground">{r.description}</p>}
                      {r.responseNotes && <p className="mt-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-sm"><span className="font-semibold">Response: </span>{r.responseNotes}</p>}
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      {r.collector && (
                        <div className="text-right">
                          <p className="text-xs text-muted-foreground">Collector</p>
                          <p className="text-sm font-medium flex items-center gap-1"><Truck className="h-3.5 w-3.5" /> {r.collector}</p>
                        </div>
                      )}
                      <Button size="sm" variant="outline" onClick={() => setPayFor(r.id)}>
                        <Smartphone className="h-3.5 w-3.5 mr-1" /> Pay
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
              {requests.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  No requests yet. <Link to="/report" className="text-primary underline">Create one</Link>.
                </div>
              )}
            </div>
          </Card>

          <div className="space-y-6">
            <Card className="p-6 shadow-soft border-border/60 gradient-card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-lg font-semibold flex items-center gap-2"><Bell className="h-4 w-4 text-primary" /> Notifications</h3>
              </div>
              <div className="space-y-3">
                {notifications.slice(0, 5).map((n) => (
                  <div key={n.id} className="p-3 rounded-2xl bg-accent/60 border border-border/60">
                    <p className="text-sm font-semibold">{n.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{n.message}</p>
                  </div>
                ))}
                {notifications.length === 0 && <p className="text-sm text-muted-foreground">No notifications yet.</p>}
              </div>
            </Card>

            <Card className="p-6 shadow-soft border-border/60 gradient-card">
              <h3 className="font-display text-lg font-semibold mb-3">Your profile</h3>
              <p className="font-medium">{user?.fullName || "Citizen"}</p>
              {user?.email && <p className="text-sm text-muted-foreground">{user.email}</p>}
              <p className="text-sm text-muted-foreground">{user?.phone}</p>
              <p className="mt-2 text-sm text-muted-foreground">
                {[user?.province, user?.district, user?.sector, user?.cell, user?.village, user?.houseNumber].filter(Boolean).join(", ") || "Add your address when reporting waste."}
              </p>
            </Card>

            <Card className="p-6 shadow-soft border-border/60 gradient-card">
              <h3 className="font-display text-lg font-semibold mb-3 flex items-center gap-2"><MapPin className="h-4 w-4 text-primary" /> Coverage Map</h3>
              <div className="aspect-square rounded-2xl bg-gradient-to-br from-emerald-100 via-teal-100 to-sky-100 border border-border/60 relative overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_40%,hsl(var(--primary)/0.25),transparent_40%),radial-gradient(circle_at_70%_60%,hsl(200_85%_50%/0.25),transparent_40%)]" />
                <div className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
                  <div className="text-center">
                    <MapPin className="h-8 w-8 mx-auto text-primary" />
                    <p className="mt-2 font-medium">Live coverage map</p>
                    <p className="text-xs">{user?.sector ?? "Kimironko"}, {user?.district ?? "Gasabo"}</p>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>
      <PaymentDialog open={!!payFor} onOpenChange={(o) => !o && setPayFor(undefined)} requestId={payFor} defaultPhone={user?.phone} />
    </Layout>
  );
};

export default Dashboard;
