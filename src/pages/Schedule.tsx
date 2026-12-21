import { useState } from "react";
import { Layout } from "@/components/Layout";
import { Card } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { CalendarDays, CheckCircle2, Clock, Sun, Sunset } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { useAppStore } from "@/store/useAppStore";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { RequestStatusTracker } from "@/components/RequestStatusTracker";

const slots = [
  { id: "Morning (8:00 - 12:00)", label: "Morning", time: "8:00 - 12:00", icon: Sun },
  { id: "Afternoon (13:00 - 17:00)", label: "Afternoon", time: "13:00 - 17:00", icon: Sunset },
] as const;

type PickupTimeSlot = (typeof slots)[number]["id"];

const Schedule = () => {
  const [date, setDate] = useState<Date | undefined>(new Date(Date.now() + 86400000));
  const [slot, setSlot] = useState<PickupTimeSlot>("Morning (8:00 - 12:00)");
  const [submitting, setSubmitting] = useState(false);
  const { user, role, addRequest } = useAppStore();
  const navigate = useNavigate();

  const confirm = async () => {
    if (!user) {
      toast.error("Please sign in before booking a pickup appointment.");
      navigate("/login", { state: { from: "/schedule" } });
      return;
    }

    if (role === "admin" || role === "company") {
      toast.error("Only citizen accounts can book pickup appointments.");
      return;
    }

    if (!date) {
      toast.error("Pick a date");
      return;
    }

    setSubmitting(true);
    try {
      const request = await addRequest({
        userId: user.id,
        fullName: user.fullName,
        phone: user.phone,
        province: user.province,
        district: user.district,
        sector: user.sector,
        cell: user.cell,
        village: user.village,
        houseNumber: user.houseNumber,
        wasteTypes: ["Mixed"],
        scheduledDate: date.toISOString(),
        timeSlot: slot,
      });

      if (!request) {
        toast.error("Your appointment was not saved. Please try again.");
        return;
      }

      toast.success("Pickup appointment saved successfully.");
      navigate("/dashboard");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save your appointment. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout>
      <section className="container py-10 md:py-14">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent text-accent-foreground text-xs font-semibold">
            <CalendarDays className="h-3.5 w-3.5" /> Appointments
          </span>
          <h1 className="font-display text-3xl md:text-4xl font-bold mt-3">
            Schedule a <span className="text-gradient">Pickup</span>
          </h1>
          <p className="text-muted-foreground mt-2">
            Choose your preferred date and time slot. We'll handle the rest.
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-6 max-w-5xl mx-auto">
          <Card className="p-6 shadow-soft border-border/60 gradient-card">
            <h3 className="font-display text-lg font-semibold mb-3">Pick a date</h3>
            <Calendar
              mode="single"
              selected={date}
              onSelect={setDate}
              disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))}
              initialFocus
              className="p-0 pointer-events-auto"
            />
          </Card>

          <Card className="p-6 shadow-soft border-border/60 gradient-card flex flex-col">
            <h3 className="font-display text-lg font-semibold mb-3">Pick a time slot</h3>
            <div className="grid gap-3">
              {slots.map((s) => {
                const active = slot === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSlot(s.id)}
                    className={cn(
                      "flex items-center gap-4 p-4 rounded-2xl border-2 transition-smooth text-left",
                      active
                        ? "border-primary bg-accent shadow-soft"
                        : "border-border hover:border-primary/40"
                    )}
                  >
                    <div className={cn("h-12 w-12 rounded-xl grid place-items-center",
                      active ? "gradient-eco text-primary-foreground" : "bg-muted text-muted-foreground")}>
                      <s.icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold">{s.label}</p>
                      <p className="text-sm text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> {s.time}
                      </p>
                    </div>
                    {active && <CheckCircle2 className="h-5 w-5 text-primary" />}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 p-4 rounded-2xl bg-accent/60 border border-border">
              <p className="text-sm text-muted-foreground">Summary</p>
              <p className="font-semibold mt-1">
                {date ? format(date, "EEEE, d MMMM yyyy") : "—"} • {slots.find((s) => s.id === slot)?.label}
              </p>
            </div>

            <Button onClick={confirm} disabled={submitting} size="lg" className="mt-6 gradient-eco border-0 shadow-soft">
              {submitting ? "Saving appointment…" : "Confirm Appointment"}
            </Button>
          </Card>
        </div>

        <div className="max-w-5xl mx-auto mt-8">
          <RequestStatusTracker title="Live Pickup Tracker" />
        </div>
      </section>
    </Layout>
  );
};

export default Schedule;
