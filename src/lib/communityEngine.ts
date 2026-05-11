export interface UmugandaEvent {
  id: string;
  title: string;
  description: string;
  location: {
    sector: string;
    district: string;
    coordinates?: { lat: number; lng: number };
  };
  date: string;
  time: string;
  duration: string;
  organizer: string;
  participants: number;
  maxParticipants: number;
  status: "upcoming" | "ongoing" | "completed";
  focus: "cleanup" | "tree_planting" | "recycling" | "education";
  impact: {
    wasteCollected?: string;
    treesPlanted?: number;
    areaCleared?: string;
  };
}

export interface CommunityChallenge {
  id: string;
  title: string;
  description: string;
  type: "sector" | "district" | "citywide";
  target: string; // sector or district name
  goal: {
    metric: "reports" | "cleanups" | "participants";
    target: number;
    current: number;
  };
  reward: string;
  startDate: string;
  endDate: string;
  participants: number;
}

// Upcoming Umuganda events (last Saturday of every month in Rwanda)
export const UPCOMING_UMUGANDA: UmugandaEvent[] = [
  {
    id: "um1",
    title: "Kimironko Monthly Cleanup",
    description: "Join us for our monthly community cleanup in Kimironko sector. We'll focus on removing plastic waste from drainage channels and public spaces.",
    location: { sector: "Kimironko", district: "Gasabo" },
    date: "2026-01-31",
    time: "08:00",
    duration: "3 hours",
    organizer: "Kimironko Community Association",
    participants: 45,
    maxParticipants: 100,
    status: "upcoming",
    focus: "cleanup",
    impact: { wasteCollected: "500kg" },
  },
  {
    id: "um2",
    title: "Nyamirambo Green Day",
    description: "Tree planting and waste cleanup in Nyamirambo. Bring your own tools if possible. Refreshments provided!",
    location: { sector: "Nyamirambo", district: "Nyarugenge" },
    date: "2026-01-31",
    time: "07:30",
    duration: "4 hours",
    organizer: "Nyamirambo Youth Group",
    participants: 32,
    maxParticipants: 80,
    status: "upcoming",
    focus: "tree_planting",
    impact: { treesPlanted: 50, wasteCollected: "300kg" },
  },
  {
    id: "um3",
    title: "Gasabo District Clean-a-thon",
    description: "Major cleanup across multiple sectors in Gasabo. Compete with other sectors for the cleanest community award!",
    location: { sector: "Remera", district: "Gasabo" },
    date: "2026-02-28",
    time: "08:00",
    duration: "3 hours",
    organizer: "Gasabo District Office",
    participants: 120,
    maxParticipants: 200,
    status: "upcoming",
    focus: "cleanup",
    impact: { wasteCollected: "2 tons" },
  },
  {
    id: "um4",
    title: "Kicukiro Recycling Workshop",
    description: "Learn how to sort and recycle different waste types. Practical session with recycling experts.",
    location: { sector: "Niboye", district: "Kicukiro" },
    date: "2026-02-28",
    time: "09:00",
    duration: "2 hours",
    organizer: "Kicukiro Environmental Club",
    participants: 25,
    maxParticipants: 50,
    status: "upcoming",
    focus: "education",
    impact: {},
  },
];

// Active community challenges
export const ACTIVE_CHALLENGES: CommunityChallenge[] = [
  {
    id: "ch1",
    title: "Cleanest Sector Challenge",
    description: "Which sector can submit the most waste reports this month? The winning sector gets a community park upgrade!",
    type: "sector",
    target: "Kimironko",
    goal: { metric: "reports", target: 100, current: 67 },
    reward: "Community Park Upgrade + 5000 RWF for association",
    startDate: "2026-01-01",
    endDate: "2026-01-31",
    participants: 45,
  },
  {
    id: "ch2",
    title: "Gasabo District Cleanup Cup",
    description: "District-wide competition. Most active community wins recognition and resources for waste infrastructure.",
    type: "district",
    target: "Gasabo",
    goal: { metric: "participants", target: 500, current: 320 },
    reward: "New Community Collection Center",
    startDate: "2026-01-01",
    endDate: "2026-03-31",
    participants: 320,
  },
  {
    id: "ch3",
    title: "Kigali Zero Waste Month",
    description: "City-wide initiative to reduce waste going to landfill. Track your impact!",
    type: "citywide",
    target: "Kigali City",
    goal: { metric: "cleanups", target: 1000, current: 487 },
    reward: "City Recognition + Media Feature",
    startDate: "2026-01-01",
    endDate: "2026-01-31",
    participants: 892,
  },
];

// Suggested areas needing Umuganda (based on report density)
export interface SuggestedArea {
  sector: string;
  district: string;
  priority: "high" | "medium" | "low";
  reason: string;
  estimatedParticipants: number;
  recentReports: number;
}

export const SUGGESTED_UMUGANDA_AREAS: SuggestedArea[] = [
  {
    sector: "Kimisagara",
    district: "Nyarugenge",
    priority: "high",
    reason: "15 waste reports in the past week - drainage blockage risk",
    estimatedParticipants: 40,
    recentReports: 15,
  },
  {
    sector: "Gatenga",
    district: "Kicukiro",
    priority: "medium",
    reason: "8 reports near main road - visibility issue",
    estimatedParticipants: 25,
    recentReports: 8,
  },
  {
    sector: "Muhoza",
    district: "Musanze",
    priority: "medium",
    reason: "6 reports near tourist area - affects visitors",
    estimatedParticipants: 30,
    recentReports: 6,
  },
];

// Community impact stats
export interface CommunityImpact {
  totalUmugandas: number;
  totalParticipants: number;
  wasteCollected: string;
  treesPlanted: number;
  activeVolunteers: number;
  cleanSectors: number;
}

export const COMMUNITY_IMPACT: CommunityImpact = {
  totalUmugandas: 156,
  totalParticipants: 12480,
  wasteCollected: "45 tons",
  treesPlanted: 3200,
  activeVolunteers: 2340,
  cleanSectors: 28,
};

// Cleanliness score by sector (updated weekly based on reports)
export interface SectorScore {
  sector: string;
  district: string;
  score: number; // 0-100
  trend: "up" | "down" | "stable";
  lastUpdated: string;
}

export const SECTOR_CLEANLINESS_SCORES: SectorScore[] = [
  { sector: "Kimironko", district: "Gasabo", score: 92, trend: "up", lastUpdated: "2026-01-15" },
  { sector: "Remera", district: "Gasabo", score: 88, trend: "stable", lastUpdated: "2026-01-15" },
  { sector: "Muhoza", district: "Musanze", score: 95, trend: "up", lastUpdated: "2026-01-15" },
  { sector: "Tumba", district: "Huye", score: 89, trend: "up", lastUpdated: "2026-01-15" },
  { sector: "Nyamirambo", district: "Nyarugenge", score: 74, trend: "down", lastUpdated: "2026-01-15" },
  { sector: "Kimisagara", district: "Nyarugenge", score: 71, trend: "down", lastUpdated: "2026-01-15" },
  { sector: "Niboye", district: "Kicukiro", score: 87, trend: "stable", lastUpdated: "2026-01-15" },
  { sector: "Kanombe", district: "Kicukiro", score: 85, trend: "up", lastUpdated: "2026-01-15" },
  { sector: "Gatenga", district: "Kicukiro", score: 79, trend: "down", lastUpdated: "2026-01-15" },
  { sector: "Kagarama", district: "Kicukiro", score: 91, trend: "up", lastUpdated: "2026-01-15" },
];

// Helper functions
export function getCleanlinessColor(score: number): string {
  if (score >= 90) return "text-emerald-500";
  if (score >= 80) return "text-teal-500";
  if (score >= 70) return "text-yellow-500";
  if (score >= 60) return "text-orange-500";
  return "text-red-500";
}

export function getCleanlinessBg(score: number): string {
  if (score >= 90) return "bg-emerald-500";
  if (score >= 80) return "bg-teal-500";
  if (score >= 70) return "bg-yellow-500";
  if (score >= 60) return "bg-orange-500";
  return "bg-red-500";
}

export function getTrendIcon(trend: SectorScore["trend"]): string {
  switch (trend) {
    case "up": return "📈";
    case "down": return "📉";
    case "stable": return "➡️";
  }
}

// Format event date
export function formatEventDate(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffDays = Math.ceil((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) return "Past";
  if (diffDays === 0) return "Today!";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays <= 7) return `In ${diffDays} days`;
  
  return date.toLocaleDateString("en-RW", { 
    day: "numeric", 
    month: "short",
    year: "numeric"
  });
}
