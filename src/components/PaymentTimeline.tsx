import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAppStore } from "@/store/useAppStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CreditCard, Clock, CheckCircle2, XCircle, ShieldCheck, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const safeFormatDate = (d: string | Date, fmt: string) => {
  try { return format(new Date(d), fmt); } catch { return "—"; }
};

type PaymentStatus = "pending" | "paid" | "failed";

interface PaymentRow {
  id: string;
  amount: number;
  method: string;
  phone: string | null;
  status: PaymentStatus;
  reference: string;
  created_at: string;
  user_id: string;
  request_id: string | null;
}

const STAGES: { key: PaymentStatus; label: string; icon: any; desc: string }[] = [
  { key: "pending", label: "Initiated", icon: Clock, desc: "Awaiting MoMo confirmation" },
  { key: "paid", label: "Paid", icon: CheckCircle2, desc: "Funds received" },
  { key: "failed", label: "Failed", icon: XCircle, desc: "Transaction rejected" },
];

const stageColor: Record<PaymentStatus, string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  paid: "bg-emerald-100 text-emerald-800 border-emerald-200",
  failed: "bg-red-100 text-red-800 border-red-200",
};

export const PaymentTimeline = ({ requestId }: { requestId: string }) => {
  const role = useAppStore((s) => s.role);
  const isAdmin = role === "admin";
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [verifying, setVerifying] = useState<string | null>(null);

  // Initial load only - no realtime subscription to prevent infinite loops
  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from("payments")
        .select("*")
        .eq("request_id", requestId)
        .order("created_at", { ascending: false });
      setPayments(data as PaymentRow[] || []);
    };
    load();
  }, [requestId]);

  const verifyPayment = async (id: string) => {
    setVerifying(id);
    const { error } = await supabase.from("payments").update({ status: "paid" }).eq("id", id);
    setVerifying(null);
    if (error) return toast.error(error.message);
    toast.success("Payment verified");
  };

  if (payments.length === 0) {
    return (
      <div className="mt-4 pt-3 border-t border-border/60">
        <p className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <CreditCard className="h-3 w-3" /> Payment
        </p>
        <p className="text-xs text-muted-foreground mt-1">No payment recorded for this request yet.</p>
      </div>
    );
  }

  return (
    <div className="mt-4 pt-3 border-t border-border/60 space-y-3">
      <p className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
        <CreditCard className="h-3 w-3" /> Payment Timeline
      </p>
      {payments.map((p) => {
        // Reached stages: pending always reached; paid/failed reached if matches current status.
        const reachedIdx = p.status === "pending" ? 0 : p.status === "paid" ? 1 : 2;
        const visibleStages = p.status === "failed"
          ? [STAGES[0], STAGES[2]]
          : [STAGES[0], STAGES[1]];

        return (
          <div key={p.id} className="rounded-xl border border-border bg-background/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <p className="text-sm font-semibold">
                  {p.amount.toLocaleString()} RWF • {p.method}
                </p>
                <p className="text-[11px] text-muted-foreground font-mono">{p.reference}</p>
              </div>
              <Badge variant="outline" className={cn("border capitalize", stageColor[p.status])}>
                {p.status}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {visibleStages.map((s, i) => {
                const reached = p.status === "failed" ? i <= 1 : i <= reachedIdx;
                const current =
                  (p.status === "pending" && i === 0) ||
                  (p.status === "paid" && s.key === "paid") ||
                  (p.status === "failed" && s.key === "failed");
                return (
                  <div key={s.key} className="flex items-start gap-2">
                    <div
                      className={cn(
                        "h-7 w-7 rounded-full grid place-items-center border-2 shrink-0 transition-smooth",
                        reached
                          ? s.key === "failed"
                            ? "bg-destructive border-transparent text-destructive-foreground"
                            : "gradient-eco border-transparent text-primary-foreground"
                          : "bg-background border-border text-muted-foreground",
                        current && "ring-4 ring-primary/20 animate-pulse"
                      )}
                    >
                      <s.icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="leading-tight">
                      <p className={cn("text-xs font-medium", reached ? "text-foreground" : "text-muted-foreground")}>
                        {s.label}
                      </p>
                      <p className="text-[10px] text-muted-foreground">{s.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span>Initiated {safeFormatDate(p.created_at, "d MMM, HH:mm")}</span>
              {isAdmin && p.status === "pending" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7"
                  onClick={() => verifyPayment(p.id)}
                  disabled={verifying === p.id}
                >
                  {verifying === p.id ? (
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-3 w-3 mr-1" />
                  )}
                  Verify payment
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
