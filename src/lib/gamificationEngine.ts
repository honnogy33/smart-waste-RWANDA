import { User } from "@/store/useAppStore";

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  requirement: number; // points or count needed
  type: "points" | "reports" | "streak" | "referrals";
}

export const BADGES: Badge[] = [
  // Points-based badges
  { id: "seedling", name: "Seedling", description: "Started your eco journey (100 points)", icon: "🌱", color: "from-green-300 to-green-500", requirement: 100, type: "points" },
  { id: "sprout", name: "Sprout", description: "Growing green habits (250 points)", icon: "🌿", color: "from-emerald-400 to-emerald-600", requirement: 250, type: "points" },
  { id: "gardener", name: "Gardener", description: "Nurturing the environment (500 points)", icon: "🌳", color: "from-teal-400 to-teal-600", requirement: 500, type: "points" },
  { id: "eco_hero", name: "Eco Hero", description: "Champion of cleanliness (1000 points)", icon: "🦸", color: "from-cyan-400 to-blue-600", requirement: 1000, type: "points" },
  { id: "planet_guardian", name: "Planet Guardian", description: "Defending Rwanda's beauty (2000 points)", icon: "🌍", color: "from-blue-500 to-indigo-600", requirement: 2000, type: "points" },
  { id: "eco_legend", name: "Eco Legend", description: "Legendary environmentalist (5000 points)", icon: "👑", color: "from-purple-500 to-pink-600", requirement: 5000, type: "points" },

  // Report-based badges
  { id: "first_report", name: "First Step", description: "Submitted your first report", icon: "📋", color: "from-amber-300 to-amber-500", requirement: 1, type: "reports" },
  { id: "reporter", name: "Reporter", description: "10 reports submitted", icon: "📢", color: "from-orange-400 to-orange-600", requirement: 10, type: "reports" },
  { id: "watchdog", name: "Watchdog", description: "50 reports - keeping eyes on the city", icon: "👀", color: "from-red-400 to-red-600", requirement: 50, type: "reports" },
  { id: "guardian", name: "Guardian", description: "100 reports - city protector!", icon: "🛡️", color: "from-purple-500 to-purple-700", requirement: 100, type: "reports" },

  // Streak badges
  { id: "week_warrior", name: "Week Warrior", description: "7-day reporting streak", icon: "🔥", color: "from-red-400 to-orange-500", requirement: 7, type: "streak" },
  { id: "month_master", name: "Month Master", description: "30-day reporting streak", icon: "📅", color: "from-pink-400 to-rose-500", requirement: 30, type: "streak" },
  { id: "habit_hero", name: "Habit Hero", description: "90-day reporting streak", icon: "💎", color: "from-violet-400 to-purple-600", requirement: 90, type: "streak" },

  // Referral badges
  { id: "influencer", name: "Influencer", description: "Referred 3 friends", icon: "📣", color: "from-sky-400 to-blue-500", requirement: 3, type: "referrals" },
  { id: "community_leader", name: "Community Leader", description: "Referred 10 friends", icon: "🤝", color: "from-indigo-400 to-indigo-600", requirement: 10, type: "referrals" },
];

export interface Reward {
  id: string;
  name: string;
  description: string;
  pointsCost: number;
  category: "airtime" | "merchandise" | "service" | "recognition";
  icon: string;
  available: boolean;
}

export const REWARDS: Reward[] = [
  // Airtime rewards
  { id: "airtime_500", name: "500 RWF Airtime", description: "Mobile credit for any network", pointsCost: 100, category: "airtime", icon: "📱", available: true },
  { id: "airtime_1000", name: "1,000 RWF Airtime", description: "Mobile credit for any network", pointsCost: 180, category: "airtime", icon: "📱", available: true },
  { id: "airtime_2000", name: "2,000 RWF Airtime", description: "Mobile credit for any network", pointsCost: 340, category: "airtime", icon: "📱", available: true },
  { id: "airtime_5000", name: "5,000 RWF Airtime", description: "Mobile credit for any network", pointsCost: 800, category: "airtime", icon: "📱", available: true },

  // Merchandise rewards
  { id: "eco_bag", name: "Eco Shopping Bag", description: "Reusable bag with Smart Waste Rwanda logo", pointsCost: 150, category: "merchandise", icon: "🛍️", available: true },
  { id: "water_bottle", name: "Eco Water Bottle", description: "Stainless steel bottle", pointsCost: 300, category: "merchandise", icon: "💧", available: true },
  { id: "eco_tshirt", name: "Eco Hero T-Shirt", description: "Limited edition organic cotton tee", pointsCost: 500, category: "merchandise", icon: "👕", available: true },
  { id: "compost_bin", name: "Home Compost Bin", description: "Start composting at home", pointsCost: 800, category: "merchandise", icon: "♻️", available: true },
  { id: "solar_lamp", name: "Solar LED Lamp", description: "Eco-friendly lighting", pointsCost: 1200, category: "merchandise", icon: "💡", available: true },

  // Service rewards
  { id: "free_pickup", name: "Free Pickup", description: "One free waste collection", pointsCost: 200, category: "service", icon: "🚛", available: true },
  { id: "priority_pickup", name: "Priority Pickup", description: "Same-day collection service", pointsCost: 350, category: "service", icon: "⚡", available: true },
  { id: "compost_workshop", name: "Composting Workshop", description: "Learn home composting", pointsCost: 400, category: "service", icon: "🌱", available: true },

  // Recognition rewards
  { id: "social_shoutout", name: "Social Media Shoutout", description: "Featured on our platforms", pointsCost: 500, category: "recognition", icon: "📢", available: true },
  { id: "certificate", name: "Certificate of Recognition", description: "Official eco-warrior certificate", pointsCost: 300, category: "recognition", icon: "📜", available: true },
  { id: "tree_dedication", name: "Tree Dedication", description: "We'll plant a tree in your name", pointsCost: 1000, category: "recognition", icon: "🌳", available: true },
];

// Points calculation
export const POINTS = {
  SUBMIT_REPORT: 10,
  PHOTO_UPLOAD: 5,
  GPS_ACCURATE: 3,
  PRIORITY_REPORT: 15, // Reports that become high priority
  COMPLETED_PICKUP: 20,
  REFERRAL: 50,
  STREAK_BONUS: 5, // Daily bonus
  UMUGANDA_PARTICIPATION: 100,
  COMMUNITY_CLEANUP: 75,
};

export function calculateEarnedBadges(
  user: User,
  totalReports: number,
  currentStreak: number,
  referrals: number
): Badge[] {
  const earnedBadges: Badge[] = [];

  for (const badge of BADGES) {
    let hasEarned = false;
    switch (badge.type) {
      case "points":
        hasEarned = user.ecoPoints >= badge.requirement;
        break;
      case "reports":
        hasEarned = totalReports >= badge.requirement;
        break;
      case "streak":
        hasEarned = currentStreak >= badge.requirement;
        break;
      case "referrals":
        hasEarned = referrals >= badge.requirement;
        break;
    }
    if (hasEarned) earnedBadges.push(badge);
  }

  return earnedBadges;
}

export function getCurrentTier(points: number): { name: string; color: string; nextThreshold: number | null } {
  if (points >= 5000) return { name: "Eco Legend", color: "from-purple-500 to-pink-600", nextThreshold: null };
  if (points >= 2000) return { name: "Planet Guardian", color: "from-blue-500 to-indigo-600", nextThreshold: 5000 };
  if (points >= 1000) return { name: "Eco Hero", color: "from-cyan-400 to-blue-600", nextThreshold: 2000 };
  if (points >= 500) return { name: "Gardener", color: "from-teal-400 to-teal-600", nextThreshold: 1000 };
  if (points >= 250) return { name: "Sprout", color: "from-emerald-400 to-emerald-600", nextThreshold: 500 };
  return { name: "Seedling", color: "from-green-300 to-green-500", nextThreshold: 250 };
}

// Leaderboard entry
export interface LeaderboardEntry {
  rank: number;
  userId: string;
  fullName: string;
  points: number;
  reports: number;
  badgeCount: number;
  tier: string;
}

// Mock leaderboard data (in production this comes from backend)
export function generateMockLeaderboard(): LeaderboardEntry[] {
  return [
    { rank: 1, userId: "u1", fullName: "Jean-Pierre M.", points: 2840, reports: 45, badgeCount: 12, tier: "Planet Guardian" },
    { rank: 2, userId: "u2", fullName: "Marie Claire U.", points: 2150, reports: 38, badgeCount: 10, tier: "Planet Guardian" },
    { rank: 3, userId: "u3", fullName: "Patrick K.", points: 1890, reports: 32, badgeCount: 9, tier: "Eco Hero" },
    { rank: 4, userId: "u4", fullName: "Agnes I.", points: 1650, reports: 28, badgeCount: 8, tier: "Eco Hero" },
    { rank: 5, userId: "u5", fullName: "Emmanuel N.", points: 1420, reports: 24, badgeCount: 7, tier: "Gardener" },
    { rank: 6, userId: "u6", fullName: "Consolee M.", points: 1280, reports: 21, badgeCount: 6, tier: "Gardener" },
    { rank: 7, userId: "u7", fullName: "Robert B.", points: 1150, reports: 19, badgeCount: 6, tier: "Sprout" },
    { rank: 8, userId: "u8", fullName: "Grace U.", points: 980, reports: 16, badgeCount: 5, tier: "Sprout" },
    { rank: 9, userId: "u9", fullName: "Felix T.", points: 850, reports: 14, badgeCount: 4, tier: "Sprout" },
    { rank: 10, userId: "u10", fullName: "Diane K.", points: 720, reports: 12, badgeCount: 4, tier: "Seedling" },
  ];
}
