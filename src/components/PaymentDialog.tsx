import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Smartphone, Loader2, CheckCircle2 } from "lucide-react";
import { useT } from "@/i18n";

export const PaymentDialog = ({
  open, onOpenChange, requestId, defaultPhone,
}: { open: boolean; onOpenChange: (v: boolean) => void; requestId?: string; defaultPhone?: string }) => {
  const t = useT();
  const [method, setMethod] = useState("MTN MoMo");
  const [phone, setPhone] = useState(defaultPhone ?? "");
  const [amount, setAmount] = useState("2000");
  const [status, setStatus] = useState<"idle" | "pending" | "success">("idle");

  const submit = async () => {
    if (!phone || !amount) return toast.error("Fill all fields");
    setStatus("pending");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setStatus("idle"); return toast.error("Please sign in"); }
    const { data, error } = await supabase
      .from("payments")
      .insert({ user_id: user.id, request_id: requestId ?? null, amount: Number(amount), method, phone, status: "pending" })
      .select().single();
    if (error || !data) { setStatus("idle"); return toast.error(error?.message ?? "Payment failed"); }
    // Simulate MoMo confirmation after 2s
    setTimeout(async () => {
      await supabase.from("payments").update({ status: "paid" }).eq("id", data.id);
      setStatus("success");
      toast.success(`${t("payment.success")} • ${data.reference}`);
      setTimeout(() => { onOpenChange(false); setStatus("idle"); }, 1200);
    }, 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Smartphone className="h-5 w-5 text-primary" /> {t("payment.title")}</DialogTitle>
          <DialogDescription>Simulated Mobile Money flow (MTN MoMo / Airtel Money).</DialogDescription>
        </DialogHeader>
        {status === "success" ? (
          <div className="py-8 text-center">
            <CheckCircle2 className="h-12 w-12 text-primary mx-auto" />
            <p className="font-semibold mt-3">{t("payment.success")}</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <Label>{t("payment.method")}</Label>
              <Select value={method} onValueChange={setMethod}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="MTN MoMo">MTN MoMo</SelectItem>
                  <SelectItem value="Airtel Money">Airtel Money</SelectItem>
                  <SelectItem value="Cash">Cash on Pickup</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t("payment.phone")}</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+250 7XX XXX XXX" />
            </div>
            <div>
              <Label>{t("payment.amount")}</Label>
              <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
              <Button onClick={submit} disabled={status === "pending"} className="gradient-eco border-0">
                {status === "pending" ? (<><Loader2 className="h-4 w-4 mr-2 animate-spin" /> {t("payment.pending")}</>) : t("common.pay")}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
