import { useMemo } from "react";
import { Layout } from "@/components/Layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAppStore, RequestStatus } from "@/store/useAppStore";
import { Building2, CheckCircle2, Clock, Truck, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { useT } from "@/i18n";

const statusStyles: Record<RequestStatus, string> = {
  Pending: "bg-amber-100 text-amber-800 border-amber-200",
  Scheduled: "bg-blue-100 text-blue-800 border-blue-200",
  "In Progress": "bg-purple-100 text-purple-800 border-purple-200",
  Completed: "bg-emerald-100 text-emerald-800 border-emerald-200",
  Rejected: "bg-rose-100 text-rose-800 border-rose-200",
};

const Company = () => {
  const t = useT();
  const { user, requests, companies, updateRequest, role } = useAppStore();
  const myCompany = useMemo(() => companies.find((c) => c.ownerId === user?.id), [companies, user]);
  const jobs = useMemo(
    () => requests.filter((r) => myCompany && r.companyId === myCompany.id),
    [requests, myCompany]
  );

  const stats = [
    { l: "Assigned", v: jobs.length, icon: Truck },
    { l: "In Progress", v: jobs.filter((j) => j.status === "In Progress").length, icon: Clock },
    { l: "Completed", v: jobs.filter((j) => j.status === "Completed").length, icon: CheckCircle2 },
  ];

  const setStatus = (id: string, status: RequestStatus) => {
    updateRequest(id, { status });
    toast.success(`Job marked ${status}`);
  };

  if (role !== "company" && role !== "admin") {
    return (
      <Layout>
        <section className="container py-20 max-w-xl mx-auto text-center">
          <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground" />
          <h1 className="font-display text-2xl font-bold mt-4">Company access only</h1>
          <p className="text-muted-foreground mt-2">
            Your account is not registered as a waste collection company. Contact the admin to upgrade your role.
          </p>
        </section>
      </Layout>
    );
  }

  return (
    <Layout>
      <section className="container py-10">
        <div className="flex items-center gap-3 mb-6">
          <span className="h-10 w-10 rounded-xl gradient-eco grid place-items-center">
            <Building2 className="h-5 w-5 text-primary-foreground" />
          </span>
          <div>
            <h1 className="font-display text-3xl font-bold">{t("company.title")}</h1>
            <p className="text-sm text-muted-foreground">
              {myCompany ? `${myCompany.name} • ${myCompany.district}` : "No company profile linked yet — ask admin to create one."}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-6">
          {stats.map((s) => (
            <Card key={s.l} className="p-5 gradient-card border-border/60 shadow-soft">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">{s.l}</p>
                <s.icon className="h-4 w-4 text-primary" />
              </div>
              <p className="font-display text-3xl font-bold mt-1 text-gradient">{s.v}</p>
            </Card>
          ))}
        </div>

        <Card className="gradient-card border-border/60 shadow-soft overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Job</TableHead>
                <TableHead>Citizen</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Schedule</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobs.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.id.slice(0, 8)}</TableCell>
                  <TableCell>{r.fullName}<div className="text-xs text-muted-foreground">{r.phone}</div></TableCell>
                  <TableCell className="text-sm">{r.sector}, {r.district}</TableCell>
                  <TableCell className="text-sm">{r.scheduledDate ? format(new Date(r.scheduledDate), "PP") : "—"}</TableCell>
                  <TableCell><Badge variant="outline" className={statusStyles[r.status]}>{r.status}</Badge></TableCell>
                  <TableCell className="text-right space-x-2">
                    {r.status !== "In Progress" && r.status !== "Completed" && (
                      <Button size="sm" variant="outline" onClick={() => setStatus(r.id, "In Progress")}>Start</Button>
                    )}
                    {r.status !== "Completed" && (
                      <Button size="sm" className="gradient-eco border-0" onClick={() => setStatus(r.id, "Completed")}>Complete</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {jobs.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-10">{t("company.empty")}</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </Card>
      </section>
    </Layout>
  );
};

export default Company;
