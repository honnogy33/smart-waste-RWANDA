import { useEffect, useMemo, useState } from "react";
import { Layout } from "@/components/Layout";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAppStore, RequestStatus, WasteType } from "@/store/useAppStore";
import AnalyticsOverview from "@/pages/AnalyticsOverview";
import {
  CheckCircle2, Filter, Search, ShieldCheck, Building2, BarChart3,
  XCircle, Plus, Mic, Play, Pause, MessageSquare, Users,
  Activity, Clock, Send, Eye, Trash2, Download, CheckSquare, Square, Smartphone,
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const statusStyles: Record<RequestStatus, string> = {
  Pending: "bg-amber-100 text-amber-800 border-amber-200",
  Scheduled: "bg-blue-100 text-blue-800 border-blue-200",
  "In Progress": "bg-purple-100 text-purple-800 border-purple-200",
  Completed: "bg-emerald-100 text-emerald-800 border-emerald-200",
  Rejected: "bg-rose-100 text-rose-800 border-rose-200",
};
const COLORS = ["hsl(var(--primary))", "hsl(var(--secondary))", "#f59e0b", "#a855f7", "#06b6d4", "#ef4444"];

const Admin = () => {
  const {
    requests, updateRequest, companies, addCompany, citizenCount, webReportCount, ussdReportCount, loadAdminStats, loadRequests,
    voiceReports, approveVoiceReport, rejectVoiceReport,
    notifications, pushNotification,
  } = useAppStore();

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [province, setProvince] = useState("all");
  const [district, setDistrict] = useState("all");
  const [sector, setSector] = useState("all");
  const [wasteType, setWasteType] = useState("all");
  const [source, setSource] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [newCo, setNewCo] = useState({ name: "", phone: "", district: "", sector: "" });
  const [selectedRequest, setSelectedRequest] = useState<string | null>(null);

  useEffect(() => {
    void loadRequests();
    void loadAdminStats();
  }, [loadAdminStats, loadRequests]);

  // Voice reports state
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [voiceResponse, setVoiceResponse] = useState("");
  const [selectedVoiceReport, setSelectedVoiceReport] = useState<string | null>(null);

  // Respond to citizen state
  const [respondingTo, setRespondingTo] = useState<string | null>(null);
  const [adminMessage, setAdminMessage] = useState("");

  // Bulk actions state
  const [selectedRequests, setSelectedRequests] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState<"approve" | "reject" | "complete" | "assign" | null>(null);

  const filtered = useMemo(() => requests.filter((r) =>
    (!q || r.id.includes(q.toLowerCase()) || r.fullName.toLowerCase().includes(q.toLowerCase())) &&
    (status === "all" || r.status === status) &&
    (province === "all" || r.province === province) &&
    (district === "all" || r.district === district) &&
    (sector === "all" || r.sector === sector) &&
    (wasteType === "all" || r.wasteTypes.includes(wasteType as WasteType)) &&
    (source === "all" || (r.source ?? "Web") === source) &&
    (!dateFrom || r.createdAt.slice(0, 10) >= dateFrom) &&
    (!dateTo || r.createdAt.slice(0, 10) <= dateTo)
  ), [requests, q, status, province, district, sector, wasteType, source, dateFrom, dateTo]);

  const provinces = Array.from(new Set(requests.map((r) => r.province))).sort();
  const districts = Array.from(new Set(requests.map((r) => r.district)));
  const sectors = Array.from(new Set(requests.map((r) => r.sector))).sort();
  const allWasteTypes = Array.from(new Set(requests.flatMap((r) => r.wasteTypes))).sort();

  // Unique citizens who reported
  const citizens = useMemo(() => {
    const map = new Map<string, { name: string; phone: string; email?: string; province: string; district: string; sector: string; cell?: string; village?: string; houseNumber?: string; count: number; latestDate: string }>();
    requests.forEach((r) => {
      const key = r.phone || r.userId;
      const existing = map.get(key);
      if (existing) {
        existing.count++;
        if (r.createdAt > existing.latestDate) existing.latestDate = r.createdAt;
      } else {
        map.set(key, { name: r.fullName, phone: r.phone, email: r.email, province: r.province, district: r.district, sector: r.sector, cell: r.cell, village: r.village, houseNumber: r.houseNumber, count: 1, latestDate: r.createdAt });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [requests]);

  const stats = [
    { l: "Registered citizens", v: citizenCount, icon: Users, color: "text-teal-600" },
    { l: "Total", v: requests.length, icon: Activity, color: "text-blue-600" },
    { l: "Pending", v: requests.filter((r) => r.status === "Pending").length, icon: Clock, color: "text-amber-600" },
    { l: "Accepted", v: requests.filter((r) => r.status === "Scheduled" || r.status === "In Progress").length, icon: Clock, color: "text-purple-600" },
    { l: "Completed", v: requests.filter((r) => r.status === "Completed").length, icon: CheckCircle2, color: "text-emerald-600" },
    { l: "Rejected", v: requests.filter((r) => r.status === "Rejected").length, icon: XCircle, color: "text-rose-600" },
    { l: "Website", v: webReportCount, icon: Activity, color: "text-cyan-600" },
    { l: "USSD", v: ussdReportCount, icon: Smartphone, color: "text-indigo-600" },
  ];

  // Voice report stats
  const voiceStats = [
    { l: "Voice Reports", v: voiceReports.length },
    { l: "Pending", v: voiceReports.filter((r) => r.status === "Pending").length },
    { l: "Approved", v: voiceReports.filter((r) => r.status === "Approved").length },
    { l: "Rejected", v: voiceReports.filter((r) => r.status === "Rejected").length },
  ];

  const byDistrict = districts.map((d) => ({ name: d, value: requests.filter((r) => r.district === d).length }));
  const wasteCounts: Record<string, number> = {};
  requests.forEach((r) => r.wasteTypes.forEach((t) => { wasteCounts[t] = (wasteCounts[t] ?? 0) + 1; }));
  const byWaste = Object.entries(wasteCounts).map(([name, value]) => ({ name, value }));

  // System action log
  const systemActions = useMemo(() => {
    const actions: { id: string; type: string; message: string; time: string; icon: typeof Activity }[] = [];
    requests.forEach((r) => {
      actions.push({
        id: r.id + "-created",
        type: "Waste Report",
        message: `${r.fullName} reported ${r.wasteTypes.join(", ")} in ${r.sector}, ${r.district} via ${r.source ?? "Web"}`,
        time: r.createdAt,
        icon: Trash2,
      });
    });
    voiceReports.forEach((r) => {
      actions.push({
        id: r.id,
        type: "Voice Report",
        message: `${r.fullName} submitted a voice report (${r.status})`,
        time: r.createdAt,
        icon: Mic,
      });
    });
    return actions.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()).slice(0, 50);
  }, [requests, voiceReports]);

  const handleRespondToCitizen = async (requestId: string, citizenName: string) => {
    if (!adminMessage.trim()) return toast.error("Enter a message");
    const target = requests.find((request) => request.id === requestId) ??
      requests.filter((request) => request.phone === requestId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (target) await updateRequest(target.id, { responseNotes: adminMessage.trim() });
    pushNotification({
      title: `Admin response to ${citizenName}`,
      message: adminMessage,
    });
    toast.success(`Response sent to ${citizenName}`);
    setAdminMessage("");
    setRespondingTo(null);
  };

  const handleBulkAction = async () => {
    if (selectedRequests.length === 0) return toast.error("Select requests first");
    if (!bulkAction) return;

    const promises = selectedRequests.map(async (id) => {
      if (bulkAction === "approve") {
        await updateRequest(id, { status: "Scheduled", responseNotes: "Your waste pickup request has been accepted." });
      } else if (bulkAction === "reject") {
        await updateRequest(id, { status: "Rejected", responseNotes: "This request was declined by the administration." });
      } else if (bulkAction === "complete") {
        await updateRequest(id, { status: "Completed" });
      }
    });

    await Promise.all(promises);
    toast.success(`${selectedRequests.length} requests ${bulkAction === "reject" ? "rejected" : "processed"}`);
    setSelectedRequests([]);
    setBulkAction(null);
  };

  const exportToCSV = () => {
    const headers = ["ID", "Citizen", "Phone", "Location", "Waste Types", "Status", "Scheduled Date", "Source", "Created At"];
    const rows = filtered.map((r) => [
      r.id.slice(0, 8),
      r.fullName,
      r.phone,
      `${r.sector}, ${r.district}`,
      r.wasteTypes.join("; "),
      r.status,
      r.scheduledDate ? format(new Date(r.scheduledDate), "PPp") : "—",
      r.source ?? "Web",
      format(new Date(r.createdAt), "PPp"),
    ]);

    const csv = [headers, ...rows].map((row) => row.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `waste-requests-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exported successfully");
  };

  return (
    <Layout>
      <section className="container py-10">
        <div className="flex items-center gap-3 mb-2">
          <span className="h-10 w-10 rounded-xl gradient-eco grid place-items-center">
            <ShieldCheck className="h-5 w-5 text-primary-foreground" />
          </span>
          <div>
            <h1 className="font-display text-3xl font-bold">Admin Dashboard</h1>
            <p className="text-sm text-muted-foreground">Government operations & monitoring console</p>
          </div>
          <Button onClick={() => window.location.assign("/admin/waste-measurements/new")} className="gap-2">
            <Plus className="h-4 w-4" />
            Record measurement
          </Button>
        </div>

          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-4 gap-4 my-6">
          {stats.map((s) => (
            <Card key={s.l} className="p-5 shadow-soft border-border/60 gradient-card">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">{s.l === "Registered citizens" ? s.l : `${s.l} Requests`}</p>
                <s.icon className={`h-5 w-5 ${s.color}`} />
              </div>
              <p className="font-display text-3xl font-bold mt-1 text-gradient">{s.v}</p>
            </Card>
          ))}
        </div>

        <Tabs defaultValue="requests">
          <TabsList className="flex-wrap">
            <TabsTrigger value="requests"><Filter className="h-4 w-4 mr-1" /> Requests</TabsTrigger>
            <TabsTrigger value="citizens"><Users className="h-4 w-4 mr-1" /> Citizens</TabsTrigger>
            <TabsTrigger value="voice"><Mic className="h-4 w-4 mr-1" /> Voice Reports</TabsTrigger>
            <TabsTrigger value="companies"><Building2 className="h-4 w-4 mr-1" /> Companies</TabsTrigger>
            <TabsTrigger value="actions"><Activity className="h-4 w-4 mr-1" /> System Actions</TabsTrigger>
            <TabsTrigger value="analytics"><BarChart3 className="h-4 w-4 mr-1" /> Analytics</TabsTrigger>
          </TabsList>

          {/* ── REQUESTS TAB ── */}
          <TabsContent value="requests">
            <Card className="shadow-soft border-border/60 gradient-card">
              <div className="p-5 border-b border-border/60 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by ID or name..." className="pl-9" />
                </div>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    {(["Pending", "Scheduled", "In Progress", "Completed", "Rejected"] as const).map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={district} onValueChange={setDistrict}>
                  <SelectTrigger className="w-[180px]"><SelectValue placeholder="District" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Districts</SelectItem>
                    {districts.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={province} onValueChange={(value) => { setProvince(value); setDistrict("all"); }}>
                  <SelectTrigger><SelectValue placeholder="Province" /></SelectTrigger>
                  <SelectContent><SelectItem value="all">All Provinces</SelectItem>{provinces.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={sector} onValueChange={setSector}>
                  <SelectTrigger><SelectValue placeholder="Sector" /></SelectTrigger>
                  <SelectContent><SelectItem value="all">All Sectors</SelectItem>{sectors.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={wasteType} onValueChange={setWasteType}>
                  <SelectTrigger><SelectValue placeholder="Waste type" /></SelectTrigger>
                  <SelectContent><SelectItem value="all">All Waste Types</SelectItem>{allWasteTypes.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={source} onValueChange={setSource}>
                  <SelectTrigger><SelectValue placeholder="Source" /></SelectTrigger>
                  <SelectContent><SelectItem value="all">All Sources</SelectItem><SelectItem value="Web">Website</SelectItem><SelectItem value="USSD">USSD</SelectItem></SelectContent>
                </Select>
                <Input aria-label="From date" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
                <Input aria-label="To date" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
                <Button variant="outline" size="sm" onClick={exportToCSV}>
                  <Download className="h-4 w-4 mr-1" /> Export CSV
                </Button>
                {selectedRequests.length > 0 && (
                  <>
                    <Select value={bulkAction || ""} onValueChange={(v: any) => setBulkAction(v)}>
                      <SelectTrigger className="w-[140px]"><SelectValue placeholder="Bulk action..." /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="approve">Approve All</SelectItem>
                        <SelectItem value="complete">Complete All</SelectItem>
                        <SelectItem value="reject">Reject All</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button size="sm" onClick={handleBulkAction} className="gradient-eco border-0">
                      Apply ({selectedRequests.length})
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => { setSelectedRequests([]); setBulkAction(null); }}>
                      Clear
                    </Button>
                  </>
                )}
              </div>

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            if (selectedRequests.length === filtered.length) {
                              setSelectedRequests([]);
                            } else {
                              setSelectedRequests(filtered.map((r) => r.id));
                            }
                          }}
                        >
                          {selectedRequests.length === filtered.length ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                        </Button>
                      </TableHead>
                      <TableHead>Request</TableHead>
                      <TableHead>Citizen</TableHead>
                      <TableHead>Complete address</TableHead>
                      <TableHead>Waste</TableHead>
                      <TableHead>Schedule</TableHead>
                      <TableHead>Source</TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedRequests((prev) =>
                                prev.includes(r.id) ? prev.filter((id) => id !== r.id) : [...prev, r.id]
                              );
                            }}
                          >
                            {selectedRequests.includes(r.id) ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                          </Button>
                        </TableCell>
                        <TableCell className="font-medium">{r.id.slice(0, 8)}</TableCell>
                        <TableCell>{r.fullName}<div className="text-xs text-muted-foreground">{r.phone}</div></TableCell>
                        <TableCell className="text-sm">
                          <div>{r.province}, {r.district}, {r.sector}</div>
                          <div className="text-xs text-muted-foreground">{[r.cell, r.village, r.houseNumber].filter(Boolean).join(", ") || "No additional address"}</div>
                        </TableCell>
                        <TableCell><div className="flex flex-wrap gap-1">{r.wasteTypes.map((t) => <Badge key={t} variant="outline">{t}</Badge>)}</div></TableCell>
                        <TableCell className="text-sm">{r.scheduledDate ? format(new Date(r.scheduledDate), "PP") : "—"}</TableCell>
                        <TableCell><Badge variant="outline">{r.source ?? "Web"}</Badge></TableCell>
                        <TableCell>
                          <Select
                            value={r.companyId ?? ""}
                            onValueChange={(v) => {
                              const co = companies.find((c) => c.id === v);
                              updateRequest(r.id, { companyId: v, collector: co?.name, status: r.status === "Pending" ? "Scheduled" : r.status });
                              toast.success("Company assigned");
                            }}
                          >
                            <SelectTrigger className="h-8 w-[160px] text-xs"><SelectValue placeholder="Assign..." /></SelectTrigger>
                            <SelectContent>
                              {companies.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell><span className={cn("text-xs px-2 py-0.5 rounded-full border", statusStyles[r.status])}>{r.status}</span></TableCell>
                        <TableCell className="text-right space-x-1">
                          {r.status === "Pending" && (
                            <>
                              <Button size="sm" variant="outline" onClick={() => { updateRequest(r.id, { status: "Scheduled", responseNotes: "Your waste pickup request has been accepted." }); toast.success("Approved"); }}>
                                <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Approve
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => { updateRequest(r.id, { status: "Rejected", responseNotes: "This request was declined by the administration." }); toast("Request rejected"); }}>
                                <XCircle className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                          {r.status !== "Completed" && r.status !== "Pending" && (
                            <Button size="sm" variant="outline" onClick={() => { updateRequest(r.id, { status: "Completed" }); toast.success("Completed"); }}>
                              <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Complete
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" title="Respond to citizen" aria-label="Respond to citizen" onClick={() => { setRespondingTo(r.id); setAdminMessage(""); }}>
                            <MessageSquare className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" title="View full report" onClick={() => setSelectedRequest(r.id)}>
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filtered.length === 0 && (
                      <TableRow><TableCell colSpan={10} className="text-center py-10 text-muted-foreground">No requests match your filters.</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Respond to citizen modal */}
              {respondingTo && (() => {
                const req = requests.find((r) => r.id === respondingTo);
                if (!req) return null;
                return (
                  <div className="p-5 border-t border-border/60 bg-muted/30">
                    <h4 className="font-semibold text-sm mb-2">Respond to {req.fullName} ({req.phone})</h4>
                    <div className="flex gap-2">
                      <Input
                        value={adminMessage}
                        onChange={(e) => setAdminMessage(e.target.value)}
                        placeholder="Type your response message..."
                        className="flex-1"
                        onKeyDown={(e) => e.key === "Enter" && handleRespondToCitizen(req.id, req.fullName)}
                      />
                      <Button onClick={() => handleRespondToCitizen(req.id, req.fullName)} className="gradient-eco border-0">
                        <Send className="h-4 w-4 mr-1" /> Send
                      </Button>
                      <Button variant="outline" onClick={() => setRespondingTo(null)}>Cancel</Button>
                    </div>
                  </div>
                );
              })()}
            </Card>
          </TabsContent>

          {/* ── CITIZENS TAB ── */}
          <TabsContent value="citizens">
            <Card className="shadow-soft border-border/60 gradient-card p-6">
              <h3 className="font-display text-lg font-semibold mb-4 flex items-center gap-2">
                <Users className="h-5 w-5" /> Citizens Who Reported Waste
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-muted/50 rounded-xl p-4 text-center">
                  <p className="text-2xl font-bold">{citizens.length}</p>
                  <p className="text-xs text-muted-foreground">Total Citizens</p>
                </div>
                <div className="bg-muted/50 rounded-xl p-4 text-center">
                  <p className="text-2xl font-bold">{citizens.filter((c) => c.count > 1).length}</p>
                  <p className="text-xs text-muted-foreground">Repeat Reporters</p>
                </div>
                <div className="bg-muted/50 rounded-xl p-4 text-center">
                  <p className="text-2xl font-bold">{voiceReports.length}</p>
                  <p className="text-xs text-muted-foreground">Voice Reports</p>
                </div>
                <div className="bg-muted/50 rounded-xl p-4 text-center">
                  <p className="text-2xl font-bold">{requests.filter((r) => r.status === "Pending").length}</p>
                  <p className="text-xs text-muted-foreground">Pending Response</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Citizen</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>Address</TableHead>
                      <TableHead>Reports Made</TableHead>
                      <TableHead>Latest Activity</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {citizens.map((c) => (
                      <TableRow key={c.phone}>
                        <TableCell className="font-medium">{c.name}</TableCell>
                        <TableCell>{c.phone}<div className="text-xs text-muted-foreground">{c.email || "No email"}</div></TableCell>
                        <TableCell className="text-sm">{c.province}, {c.district}, {c.sector}<div className="text-xs text-muted-foreground">{[c.cell, c.village, c.houseNumber].filter(Boolean).join(", ")}</div></TableCell>
                        <TableCell>
                          <Badge variant={c.count > 2 ? "default" : "outline"}>{c.count} report{c.count > 1 ? "s" : ""}</Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{format(new Date(c.latestDate), "PPp")}</TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" variant="outline" onClick={() => {
                            setRespondingTo(c.phone);
                            setAdminMessage("");
                          }}>
                            <MessageSquare className="h-3.5 w-3.5 mr-1" /> Respond
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => {
                            setQ(c.name);
                            setStatus("all");
                          }}>
                            <Eye className="h-3.5 w-3.5 mr-1" /> View Reports
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {citizens.length === 0 && (
                      <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">No citizens have reported waste yet.</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Respond to citizen by phone */}
              {respondingTo && !requests.find((r) => r.id === respondingTo) && (() => {
                const citizen = citizens.find((c) => c.phone === respondingTo);
                if (!citizen) return null;
                return (
                  <div className="mt-4 p-4 bg-muted/30 rounded-xl border">
                    <h4 className="font-semibold text-sm mb-2">Send message to {citizen.name} ({citizen.phone})</h4>
                    <div className="flex gap-2">
                      <Input
                        value={adminMessage}
                        onChange={(e) => setAdminMessage(e.target.value)}
                        placeholder="Type your response message..."
                        className="flex-1"
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && adminMessage.trim()) {
                            pushNotification({ title: `Admin response to ${citizen.name}`, message: adminMessage });
                            toast.success(`Response sent to ${citizen.name}`);
                            setAdminMessage("");
                            setRespondingTo(null);
                          }
                        }}
                      />
                      <Button onClick={() => {
                        if (!adminMessage.trim()) return toast.error("Enter a message");
                        pushNotification({ title: `Admin response to ${citizen.name}`, message: adminMessage });
                        toast.success(`Response sent to ${citizen.name}`);
                        setAdminMessage("");
                        setRespondingTo(null);
                      }} className="gradient-eco border-0">
                        <Send className="h-4 w-4 mr-1" /> Send
                      </Button>
                      <Button variant="outline" onClick={() => setRespondingTo(null)}>Cancel</Button>
                    </div>
                  </div>
                );
              })()}
            </Card>
          </TabsContent>

          {/* ── VOICE REPORTS TAB ── */}
          <TabsContent value="voice">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              {voiceStats.map((s) => (
                <Card key={s.l} className="p-4 shadow-soft border-border/60 gradient-card">
                  <p className="text-sm text-muted-foreground">{s.l}</p>
                  <p className="font-display text-2xl font-bold mt-1 text-gradient">{s.v}</p>
                </Card>
              ))}
            </div>

            <div className="grid gap-4">
              {voiceReports.length === 0 ? (
                <Card className="shadow-soft border-border/60 gradient-card">
                  <div className="p-10 text-center text-muted-foreground">
                    <Mic className="h-12 w-12 mx-auto mb-3 opacity-30" />
                    <p className="text-lg font-medium">No voice reports yet</p>
                    <p className="text-sm">Voice reports submitted via USSD will appear here.</p>
                  </div>
                </Card>
              ) : (
                voiceReports.map((report) => (
                  <Card key={report.id} className={cn("shadow-soft border-border/60 gradient-card", report.status === "Pending" && "border-amber-500/50")}>
                    <div className="p-5">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "h-10 w-10 rounded-full flex items-center justify-center",
                            report.status === "Pending" ? "bg-amber-100" :
                            report.status === "Approved" ? "bg-emerald-100" : "bg-red-100"
                          )}>
                            <Mic className={cn(
                              "h-5 w-5",
                              report.status === "Pending" ? "text-amber-600" :
                              report.status === "Approved" ? "text-emerald-600" : "text-red-600"
                            )} />
                          </div>
                          <div>
                            <p className="font-semibold">{report.fullName || "Anonymous"}</p>
                            <p className="text-xs text-muted-foreground">{report.phone} • {format(new Date(report.createdAt), "PPp")}</p>
                          </div>
                        </div>
                        <span className={cn("text-xs px-3 py-1 rounded-full border font-medium",
                          report.status === "Pending" ? "bg-amber-100 text-amber-800 border-amber-200" :
                          report.status === "Approved" ? "bg-emerald-100 text-emerald-800 border-emerald-200" :
                          "bg-red-100 text-red-800 border-red-200"
                        )}>
                          {report.status}
                        </span>
                      </div>

                      {/* Audio player simulation */}
                      <div className="flex items-center gap-3 mb-3 bg-muted/50 rounded-lg p-3">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8 rounded-full"
                          onClick={() => setPlayingId(playingId === report.id ? null : report.id)}
                        >
                          {playingId === report.id ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                        </Button>
                        <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                          <div className={cn(
                            "h-full rounded-full transition-all",
                            playingId === report.id ? "bg-emerald-500 w-2/3 animate-pulse" : "bg-muted-foreground/30 w-0"
                          )} />
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {playingId === report.id ? "Playing..." : "0:00"}
                        </span>
                      </div>

                      {/* Admin response area */}
                      {selectedVoiceReport === report.id ? (
                        <div className="space-y-2">
                          <textarea
                            value={voiceResponse}
                            onChange={(e) => setVoiceResponse(e.target.value)}
                            placeholder="Enter your response message..."
                            className="w-full p-3 border rounded-lg text-sm resize-none"
                            rows={3}
                          />
                          <div className="flex gap-2">
                            <Button
                              onClick={() => {
                                approveVoiceReport(report.id, voiceResponse);
                                toast.success("Voice report approved");
                                setVoiceResponse("");
                                setSelectedVoiceReport(null);
                              }}
                              className="bg-emerald-600 hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="h-4 w-4 mr-1" /> Approve
                            </Button>
                            <Button
                              onClick={() => {
                                rejectVoiceReport(report.id, voiceResponse);
                                toast.success("Voice report rejected");
                                setVoiceResponse("");
                                setSelectedVoiceReport(null);
                              }}
                              variant="destructive"
                            >
                              <XCircle className="h-4 w-4 mr-1" /> Reject
                            </Button>
                            <Button variant="outline" onClick={() => { setSelectedVoiceReport(null); setVoiceResponse(""); }}>
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          {report.status === "Pending" && (
                            <Button variant="outline" size="sm" onClick={() => setSelectedVoiceReport(report.id)}>
                              <MessageSquare className="h-4 w-4 mr-1" /> Respond
                            </Button>
                          )}
                          {report.adminResponse && (
                            <div className="flex-1 bg-muted/50 rounded-lg p-3">
                              <p className="text-xs font-medium text-muted-foreground mb-1">Admin Response:</p>
                              <p className="text-sm">{report.adminResponse}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>

          {/* ── COMPANIES TAB ── */}
          <TabsContent value="companies">
            <Card className="p-6 gradient-card border-border/60 shadow-soft">
              <h3 className="font-display text-lg font-semibold mb-4">Register a waste collection company</h3>
              <div className="grid sm:grid-cols-4 gap-3">
                <div><Label>Name</Label><Input value={newCo.name} onChange={(e) => setNewCo({ ...newCo, name: e.target.value })} /></div>
                <div><Label>Phone</Label><Input value={newCo.phone} onChange={(e) => setNewCo({ ...newCo, phone: e.target.value })} /></div>
                <div><Label>District</Label><Input value={newCo.district} onChange={(e) => setNewCo({ ...newCo, district: e.target.value })} /></div>
                <div><Label>Sector</Label><Input value={newCo.sector} onChange={(e) => setNewCo({ ...newCo, sector: e.target.value })} /></div>
              </div>
              <Button
                className="mt-4 gradient-eco border-0"
                onClick={async () => {
                  if (!newCo.name || !newCo.phone || !newCo.district) return toast.error("Fill name, phone, district");
                  await addCompany(newCo);
                  setNewCo({ name: "", phone: "", district: "", sector: "" });
                  toast.success("Company registered");
                }}
              >
                <Plus className="h-4 w-4 mr-1" /> Add Company
              </Button>
              <div className="overflow-x-auto mt-6">
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>District</TableHead><TableHead>Sector</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {companies.map((c) => (
                      <TableRow key={c.id}><TableCell>{c.name}</TableCell><TableCell>{c.phone}</TableCell><TableCell>{c.district}</TableCell><TableCell>{c.sector ?? "—"}</TableCell></TableRow>
                    ))}
                    {companies.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">No companies yet.</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </div>
            </Card>
          </TabsContent>

          {/* ── SYSTEM ACTIONS TAB ── */}
          <TabsContent value="actions">
            <Card className="shadow-soft border-border/60 gradient-card">
              <div className="p-5 border-b border-border/60">
                <h3 className="font-display text-lg font-semibold flex items-center gap-2">
                  <Activity className="h-5 w-5" /> System Activity Log
                </h3>
                <p className="text-sm text-muted-foreground">All actions across the system in real-time</p>
              </div>
              <div className="divide-y divide-border/60">
                {systemActions.length === 0 ? (
                  <div className="p-10 text-center text-muted-foreground">
                    <Activity className="h-12 w-12 mx-auto mb-3 opacity-30" />
                    <p>No system activity yet.</p>
                  </div>
                ) : (
                  systemActions.map((action) => (
                    <div key={action.id} className="p-4 flex items-start gap-3 hover:bg-muted/30 transition-colors">
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <action.icon className="h-4 w-4 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-muted">{action.type}</span>
                          <span className="text-xs text-muted-foreground">{format(new Date(action.time), "PPp")}</span>
                        </div>
                        <p className="text-sm mt-1">{action.message}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </TabsContent>

          {/* ── ANALYTICS TAB ── */}
          <TabsContent value="analytics">
            <AnalyticsOverview embedded />
          </TabsContent>
        </Tabs>
        <Dialog open={Boolean(selectedRequest)} onOpenChange={(open) => !open && setSelectedRequest(null)}>
          {selectedRequest && (() => {
            const report = requests.find((request) => request.id === selectedRequest);
            if (!report) return null;
            return (
              <DialogContent className="glass max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Waste report {report.id.slice(0, 8)}</DialogTitle>
                  <DialogDescription>Submitted {format(new Date(report.createdAt), "PPpp")}</DialogDescription>
                </DialogHeader>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-1">
                    <h3 className="font-semibold">Citizen</h3>
                    <p>{report.fullName}</p>
                    <p className="text-sm text-muted-foreground">{report.email || "No email provided"}</p>
                    <p className="text-sm text-muted-foreground">{report.phone}</p>
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-semibold">Complete address</h3>
                    <p>{[report.province, report.district, report.sector, report.cell, report.village, report.houseNumber].filter(Boolean).join(", ")}</p>
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <h3 className="font-semibold">Waste details</h3>
                    <div className="flex flex-wrap gap-2">{report.wasteTypes.map((type) => <Badge key={type} variant="outline">{type}</Badge>)}</div>
                    <p className="text-sm">{report.description || "No additional description."}</p>
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <h3 className="font-semibold">Pickup and status</h3>
                    <p>Source: {report.source ?? "Web"}</p>
                    <p>{report.status}{report.scheduledDate ? ` · ${format(new Date(report.scheduledDate), "PPp")}` : ""}{report.timeSlot ? ` · ${report.timeSlot}` : ""}</p>
                    {report.responseNotes && <p className="text-sm text-muted-foreground">Response: {report.responseNotes}</p>}
                  </div>
                </div>
              </DialogContent>
            );
          })()}
        </Dialog>
      </section>
    </Layout>
  );
};

export default Admin;
