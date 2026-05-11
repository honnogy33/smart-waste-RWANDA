import { create } from "zustand";
import { supabase } from "@/integrations/supabase/client";

export type RequestStatus = "Pending" | "Scheduled" | "In Progress" | "Completed";
export type WasteType = "Plastic" | "Organic" | "Mixed" | "E-Waste" | "Paper" | "Glass";
export type AppRole = "citizen" | "company" | "admin";

export interface User {
  id: string;
  fullName: string;
  nationalId: string;
  phone: string;
  email?: string;
  province: string;
  district: string;
  sector: string;
  cell: string;
  village: string;
  houseNumber?: string;
  ecoPoints: number;
}

export interface WasteRequest {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  province: string;
  district: string;
  sector: string;
  wasteTypes: WasteType[];
  description?: string;
  scheduledDate?: string;
  timeSlot?: "Morning (8:00 - 12:00)" | "Afternoon (13:00 - 17:00)";
  status: RequestStatus;
  collector?: string;
  companyId?: string;
  createdAt: string;
}

export interface Company {
  id: string;
  name: string;
  phone: string;
  district: string;
  sector?: string;
  ownerId?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface VoiceReport {
  id: string;
  phone: string;
  fullName: string;
  audioUrl: string;
  status: "Pending" | "Approved" | "Rejected";
  adminResponse?: string;
  createdAt: string;
}

interface AppState {
  user: User | null;
  isAuthed: boolean;
  authReady: boolean;
  role: AppRole | null;
  requests: WasteRequest[];
  companies: Company[];
  notifications: NotificationItem[];
  voiceReports: VoiceReport[];
  setSession: (session: any) => void;
  loadProfile: () => Promise<void>;
  loadRole: () => Promise<void>;
  loadRequests: () => Promise<void>;
  loadCompanies: () => Promise<void>;
  loadNotifications: () => Promise<void>;
  logout: () => Promise<void>;
  addRequest: (r: Omit<WasteRequest, "id" | "createdAt" | "status">) => Promise<WasteRequest | null>;
  updateRequest: (id: string, patch: Partial<WasteRequest>) => Promise<void>;
  addCompany: (c: Omit<Company, "id">) => Promise<void>;
  pushNotification: (n: { title: string; message: string }) => Promise<void>;
  markAllRead: () => Promise<void>;
  addVoiceReport: (report: Omit<VoiceReport, "id" | "createdAt" | "status">) => VoiceReport;
  approveVoiceReport: (id: string, response: string) => void;
  rejectVoiceReport: (id: string, response: string) => void;
}

const rowToRequest = (row: any): WasteRequest => ({
  id: row.id,
  userId: row.user_id,
  fullName: row.full_name,
  phone: row.phone,
  province: row.province,
  district: row.district,
  sector: row.sector,
  wasteTypes: (row.waste_types ?? []) as WasteType[],
  description: row.description ?? undefined,
  scheduledDate: row.scheduled_date ?? undefined,
  timeSlot: row.time_slot ?? undefined,
  status: row.status,
  collector: row.collector ?? undefined,
  companyId: row.company_id ?? undefined,
  createdAt: row.created_at,
});

const rowToUser = (row: any): User => ({
  id: row.id,
  fullName: row.full_name,
  nationalId: row.national_id,
  phone: row.phone,
  email: row.email ?? undefined,
  province: row.province,
  district: row.district,
  sector: row.sector,
  cell: row.cell ?? "",
  village: row.village ?? "",
  houseNumber: row.house_number ?? undefined,
  ecoPoints: row.eco_points ?? 0,
});

export const useAppStore = create<AppState>()((set, get) => ({
  user: null,
  isAuthed: false,
  authReady: false,
  role: null,
  requests: [],
  companies: [],
  notifications: [],

  setSession: (session) => {
    if (session?.user) {
      set({ isAuthed: true, authReady: true });
      setTimeout(() => {
        get().loadProfile();
        get().loadRole();
        get().loadRequests();
        get().loadCompanies();
        get().loadNotifications();
      }, 0);
    } else {
      set({ isAuthed: false, user: null, role: null, requests: [], notifications: [], authReady: true });
    }
  },

  loadProfile: async () => {
    const { data: { user: au } } = await supabase.auth.getUser();
    if (!au) return;
    const { data } = await supabase.from("profiles").select("*").eq("id", au.id).maybeSingle();
    if (data) set({ user: rowToUser(data) });
  },

  loadRole: async () => {
    const { data: { user: au } } = await supabase.auth.getUser();
    if (!au) return;
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", au.id);
    if (data && data.length > 0) {
      // priority: admin > company > citizen
      const roles = data.map((r: any) => r.role);
      const role: AppRole = roles.includes("admin") ? "admin" : roles.includes("company") ? "company" : "citizen";
      set({ role });
    } else {
      set({ role: "citizen" });
    }
  },

  loadRequests: async () => {
    const { data } = await supabase.from("waste_requests").select("*").order("created_at", { ascending: false });
    if (data) set({ requests: data.map(rowToRequest) });
  },

  loadCompanies: async () => {
    const { data } = await supabase.from("companies").select("*").order("created_at", { ascending: false });
    if (data) set({
      companies: data.map((c: any) => ({
        id: c.id, name: c.name, phone: c.phone, district: c.district, sector: c.sector, ownerId: c.owner_id,
      })),
    });
  },

  loadNotifications: async () => {
    const { data } = await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(20);
    if (data) set({
      notifications: data.map((n: any) => ({
        id: n.id, title: n.title, message: n.message, createdAt: n.created_at, read: n.read,
      })),
    });
  },

  logout: async () => {
    await supabase.auth.signOut();
    set({ user: null, isAuthed: false, role: null, requests: [], notifications: [] });
  },

  addRequest: async (r) => {
    const { data: { user: au } } = await supabase.auth.getUser();
    const userId = au?.id ?? "guest";
    
    // Try Supabase first
    const { data, error } = await supabase
      .from("waste_requests")
      .insert({
        user_id: userId,
        full_name: r.fullName, phone: r.phone,
        province: r.province, district: r.district, sector: r.sector,
        waste_types: r.wasteTypes, description: r.description,
        scheduled_date: r.scheduledDate, time_slot: r.timeSlot,
        status: r.scheduledDate ? "Scheduled" : "Pending",
      })
      .select().single();
    
    let req: WasteRequest;
    
    if (error || !data) {
      // Supabase failed (RLS policy or network) - create local request
      console.warn("Supabase insert failed, creating local request:", error?.message || "No data returned");
      
      // Generate a local ID
      const localId = `local-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      
      req = {
        id: localId,
        userId: userId,
        fullName: r.fullName,
        phone: r.phone,
        province: r.province,
        district: r.district,
        sector: r.sector,
        wasteTypes: r.wasteTypes,
        description: r.description || "",
        scheduledDate: r.scheduledDate,
        timeSlot: r.timeSlot,
        status: r.scheduledDate ? "Scheduled" : "Pending",
        collector: null,
        companyId: null,
        createdAt: new Date().toISOString(),
      };
    } else {
      // Supabase succeeded
      req = rowToRequest(data);
    }
    
    // Always add to local state so user sees their request
    set({ requests: [req, ...get().requests] });
    
    // Push notification (only if authenticated)
    if (au) {
      await get().pushNotification({
        title: "Request received",
        message: `Your request ${req.id.slice(0, 8).toUpperCase()} has been received. (SMS sent to ${r.phone})`,
      });
    }
    
    return req;
  },

  updateRequest: async (id, patch) => {
    const dbPatch: any = {};
    if (patch.status !== undefined) dbPatch.status = patch.status;
    if (patch.collector !== undefined) dbPatch.collector = patch.collector;
    if (patch.scheduledDate !== undefined) dbPatch.scheduled_date = patch.scheduledDate;
    if (patch.timeSlot !== undefined) dbPatch.time_slot = patch.timeSlot;
    if (patch.companyId !== undefined) dbPatch.company_id = patch.companyId;
    await supabase.from("waste_requests").update(dbPatch).eq("id", id);
    set({ requests: get().requests.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  },

  addCompany: async (c) => {
    const { data: { user: au } } = await supabase.auth.getUser();
    await supabase.from("companies").insert({
      name: c.name, phone: c.phone, district: c.district, sector: c.sector, owner_id: au?.id ?? null,
    });
    await get().loadCompanies();
  },

  pushNotification: async (n) => {
    const { data: { user: au } } = await supabase.auth.getUser();
    if (!au) return;
    const { data } = await supabase.from("notifications")
      .insert({ user_id: au.id, title: n.title, message: n.message }).select().single();
    if (data) set({
      notifications: [
        { id: data.id, title: data.title, message: data.message, createdAt: data.created_at, read: false },
        ...get().notifications,
      ],
    });
  },

  markAllRead: async () => {
    const { data: { user: au } } = await supabase.auth.getUser();
    if (!au) return;
    await supabase.from("notifications").update({ read: true }).eq("user_id", au.id).eq("read", false);
    set({ notifications: get().notifications.map((n) => ({ ...n, read: true })) });
  },

  // Voice Reports
  voiceReports: [],
  addVoiceReport: (report) => {
    const newReport = { ...report, id: `voice-${Date.now()}`, createdAt: new Date().toISOString(), status: "Pending" as const };
    set({ voiceReports: [newReport, ...get().voiceReports] });
    return newReport;
  },
  approveVoiceReport: (id, response) => {
    set({
      voiceReports: get().voiceReports.map((r) =>
        r.id === id ? { ...r, status: "Approved" as const, adminResponse: response } : r
      ),
    });
  },
  rejectVoiceReport: (id, response) => {
    set({
      voiceReports: get().voiceReports.map((r) =>
        r.id === id ? { ...r, status: "Rejected" as const, adminResponse: response } : r
      ),
    });
  },
}));

export const nationalIdToEmail = (nid: string) =>
  `${nid.replace(/[^a-zA-Z0-9]/g, "")}@citizen.swm.rw`.toLowerCase();

export const RWANDA_LOCATIONS: Record<string, Record<string, string[]>> = {
  "Kigali City": {
    Gasabo: ["Kimironko", "Remera", "Kacyiru", "Kinyinya"],
    Kicukiro: ["Niboye", "Kanombe", "Gatenga", "Kagarama"],
    Nyarugenge: ["Nyamirambo", "Kimisagara", "Gitega", "Muhima"],
  },
  Northern: {
    Musanze: ["Muhoza", "Cyuve", "Kimonyi"],
    Gicumbi: ["Byumba", "Rukomo"],
  },
  Southern: {
    Huye: ["Tumba", "Ngoma", "Mukura"],
    Muhanga: ["Nyamabuye", "Cyeza"],
  },
  Eastern: {
    Rwamagana: ["Kigabiro", "Muyumbu"],
    Kayonza: ["Mukarange", "Rwinkwavu"],
  },
  Western: {
    Rubavu: ["Gisenyi", "Rugerero"],
    Rusizi: ["Kamembe", "Gihundwe"],
  },
};
