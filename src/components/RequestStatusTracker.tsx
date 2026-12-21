import { useEffect, useMemo, useCallback, useRef, memo } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAppStore, RequestStatus, WasteRequest } from "@/store/useAppStore";
import { supabase } from "@/integrations/supabase/client";
import { Clock, CalendarCheck, Truck, CheckCircle2, MapPin, Recycle } from "lucide-react";
import { PickupMiniMap } from "@/components/PickupMiniMap";
import { PaymentTimeline } from "@/components/PaymentTimeline";
import { format, formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";

const safeFormatDate = (d: string | Date, fmt: string) => {
  try { return format(new Date(d), fmt); } catch { return "—"; }
};
const safeDistance = (d: string | Date) => {
  try { return formatDistanceToNow(new Date(d), { addSuffix: true }); } catch { return "recently"; }
};

const MILESTONES: { key: RequestStatus; label: string; icon: any; desc: string }[] = [
  { key: "Pending", label: "Pending", icon: Clock, desc: "Request received" },
  { key: "Scheduled", label: "Scheduled", icon: CalendarCheck, desc: "Pickup planned" },
  { key: "In Progress", label: "In Progress", icon: Truck, desc: "Collector on the way" },
  { key: "Completed", label: "Completed", icon: CheckCircle2, desc: "Waste collected" },
];

const statusIndex = (s: RequestStatus) => MILESTONES.findIndex((m) => m.key === s);

const statusColors: Record<RequestStatus, string> = {
  Pending: "bg-amber-100 text-amber-800 border-amber-200",
  Scheduled: "bg-blue-100 text-blue-800 border-blue-200",
  "In Progress": "bg-purple-100 text-purple-800 border-purple-200",
  Completed: "bg-emerald-100 text-emerald-800 border-emerald-200",
  Rejected: "bg-rose-100 text-rose-800 border-rose-200",
};

interface Props {
  highlightId?: string | null;
  limit?: number;
  title?: string;
}

export const RequestStatusTracker = memo(({ highlightId, limit = 3, title = "Live Request Tracker" }: Props) => {
  const { requests } = useAppStore();

  // No loadRequests call - rely on store's existing state to prevent infinite loops

  const visible = useMemo(() => {
    const sorted = [...requests].sort(
      (a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)
    );
    if (highlightId) {
      const pinned = sorted.find((r) => r.id === highlightId);
      const rest = sorted.filter((r) => r.id !== highlightId);
      return [pinned, ...rest].filter(Boolean).slice(0, limit) as WasteRequest[];
    }
    return sorted.slice(0, limit);
  }, [requests, highlightId, limit]);

  if (visible.length === 0) {
    return (
      <Card className="p-6 shadow-soft border-border/60 gradient-card">
        <h3 className="font-display text-lg font-semibold flex items-center gap-2">
          <Recycle className="h-4 w-4 text-primary" /> {title}
        </h3>
        <p className="text-sm text-muted-foreground mt-2">
          No requests yet. Submit one and watch its progress live here.
        </p>
      </Card>
    );
  }

  return (
    <Card className="p-6 shadow-soft border-border/60 gradient-card">
      <div className="flex items-center justify-between mb-5">
        <h3 className="font-display text-lg font-semibold flex items-center gap-2">
          <Recycle className="h-4 w-4 text-primary" /> {title}
        </h3>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
          </span>
          Live
        </span>
      </div>

      <div className="space-y-6">
        {visible.map((r) => {
          const idx = statusIndex(r.status);
          const progressPct = ((idx + 1) / MILESTONES.length) * 100;
          return (
            <div
              key={r.id}
              className={cn(
                "p-4 rounded-2xl border bg-background/60 transition-smooth",
                highlightId === r.id ? "border-primary shadow-soft" : "border-border"
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">
                    Request #{r.id.slice(0, 8).toUpperCase()}
                  </p>
                  <p className="font-semibold text-sm flex items-center gap-1.5 mt-0.5">
                    <MapPin className="h-3.5 w-3.5 text-primary" />
                    {r.sector}, {r.district}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {r.wasteTypes.join(", ")} • {safeDistance(r.createdAt)}
                  </p>
                </div>
                <Badge variant="outline" className={cn("border", statusColors[r.status])}>
                  {r.status}
                </Badge>
              </div>

              {/* Progress bar */}
              <div className="relative h-1.5 w-full bg-muted rounded-full overflow-hidden mb-4">
                <div
                  className="absolute inset-y-0 left-0 gradient-eco transition-all duration-700"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {/* Milestones */}
              <div className="grid grid-cols-4 gap-2">
                {MILESTONES.map((m, i) => {
                  const reached = i <= idx;
                  const current = i === idx;
                  return (
                    <div key={m.key} className="flex flex-col items-center text-center">
                      <div
                        className={cn(
                          "h-9 w-9 rounded-full grid place-items-center border-2 transition-smooth",
                          reached
                            ? "gradient-eco border-transparent text-primary-foreground shadow-soft"
                            : "bg-background border-border text-muted-foreground",
                          current && "ring-4 ring-primary/20 animate-pulse"
                        )}
                      >
                        <m.icon className="h-4 w-4" />
                      </div>
                      <p
                        className={cn(
                          "text-[11px] font-medium mt-1.5 leading-tight",
                          reached ? "text-foreground" : "text-muted-foreground"
                        )}
                      >
                        {m.label}
                      </p>
                      <p className="text-[10px] text-muted-foreground leading-tight hidden sm:block">
                        {m.desc}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Mini map */}
              <div className="mt-4">
                <PickupMiniMap
                  seed={r.id}
                  sector={r.sector}
                  district={r.district}
                  status={r.status}
                />
              </div>

              {/* Timestamps */}
              <div className="mt-4 pt-3 border-t border-border/60 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                <div>
                  <span className="block uppercase tracking-wider text-[10px]">Created</span>
                  <span className="text-foreground font-medium">
                    {safeFormatDate(r.createdAt, "d MMM yyyy, HH:mm")}
                  </span>
                </div>
                {r.scheduledDate && (
                  <div>
                    <span className="block uppercase tracking-wider text-[10px]">Scheduled</span>
                    <span className="text-foreground font-medium">
                      {safeFormatDate(r.scheduledDate, "d MMM yyyy")}
                      {r.timeSlot ? ` • ${r.timeSlot.split(" ")[0]}` : ""}
                    </span>
                  </div>
                )}
                {r.collector && (
                  <div className="col-span-2">
                    <span className="block uppercase tracking-wider text-[10px]">Collector</span>
                    <span className="text-foreground font-medium">{r.collector}</span>
                  </div>
                )}
              </div>

              {/* Live payment status timeline */}
              <PaymentTimeline requestId={r.id} />
            </div>
          );
        })}
      </div>
    </Card>
  );
});
