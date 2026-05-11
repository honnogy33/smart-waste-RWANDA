import { WasteRequest, WasteType } from "@/store/useAppStore";

export interface PriorityScore {
  requestId: string;
  score: number;
  factors: {
    densityScore: number;
    timeScore: number;
    riskScore: number;
    urgencyBonus: number;
  };
  priority: "Critical" | "High" | "Medium" | "Low";
}

// Location density data (simulated - in production this would come from analytics)
const DENSITY_MULTIPLIERS: Record<string, number> = {
  "Kimironko": 1.5,
  "Remera": 1.4,
  "Nyamirambo": 1.6,
  "Kimisagara": 1.3,
  "Muhima": 1.2,
  "Kacyiru": 1.1,
  "Kinyinya": 1.0,
  "Niboye": 1.3,
  "Kanombe": 1.2,
  "Gatenga": 1.1,
  "Kagarama": 1.0,
  "Gitega": 1.2,
  "Muhoza": 0.9,
  "Cyuve": 0.7,
  "Kimonyi": 0.8,
  "Byumba": 0.8,
  "Rukomo": 0.7,
  "Tumba": 0.9,
  "Ngoma": 0.8,
  "Mukura": 0.7,
  "Nyamabuye": 0.8,
  "Cyeza": 0.7,
  "Kigabiro": 0.8,
  "Muyumbu": 0.7,
  "Mukarange": 0.7,
  "Rwinkwavu": 0.6,
  "Gisenyi": 0.9,
  "Rugerero": 0.8,
  "Kamembe": 0.8,
  "Gihundwe": 0.7,
};

// Risk weights for waste types
const WASTE_RISK_SCORES: Record<WasteType, number> = {
  "E-Waste": 10,      // High toxicity
  "Glass": 7,         // Injury risk
  "Plastic": 5,       // Environmental hazard
  "Mixed": 6,         // Unknown composition
  "Paper": 2,         // Low risk
  "Organic": 3,       // Disease/odor risk
};

// Time decay factor (older reports get higher priority)
const TIME_DECAY_HOURS = 24;
const MAX_TIME_SCORE = 10;

/**
 * Calculate priority score for a waste request
 * Score range: 0-100
 * 
 * Formula: 
 * - Density (30%): Population density multiplier of the sector
 * - Time Urgency (30%): How long since report submitted
 * - Risk Level (25%): Waste type toxicity/injury risk
 * - Urgency Bonus (15%): Additional factors like photo evidence, description keywords
 */
export function calculatePriorityScore(
  request: WasteRequest,
  nearbyReports: number = 0
): PriorityScore {
  const now = new Date();
  const createdAt = new Date(request.createdAt);
  const hoursSinceReport = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60);

  // 1. Density Score (0-30 points)
  const densityMultiplier = DENSITY_MULTIPLIERS[request.sector] ?? 1.0;
  const nearbyBonus = Math.min(nearbyReports * 2, 10); // Up to 10 points for clusters
  const densityScore = Math.min(30, (densityMultiplier * 15) + nearbyBonus);

  // 2. Time Score (0-30 points) - older reports get higher priority
  const timeFactor = Math.min(hoursSinceReport / TIME_DECAY_HOURS, 1);
  const timeScore = Math.min(30, timeFactor * MAX_TIME_SCORE * 3);

  // 3. Risk Score (0-25 points) - based on waste type
  const maxRisk = 10;
  const wasteTypeRisk = request.wasteTypes.reduce((sum, type) => 
    sum + (WASTE_RISK_SCORES[type] ?? 5), 0
  ) / request.wasteTypes.length;
  const riskScore = Math.min(25, (wasteTypeRisk / maxRisk) * 25);

  // 4. Urgency Bonus (0-15 points)
  let urgencyBonus = 0;
  const urgencyKeywords = ["urgent", "emergency", "hazardous", "medical", "hospital", "school"];
  if (request.description) {
    const desc = request.description.toLowerCase();
    if (urgencyKeywords.some(kw => desc.includes(kw))) {
      urgencyBonus += 10;
    }
  }
  // Scheduled pickup gets lower urgency
  if (request.scheduledDate) {
    urgencyBonus -= 5;
  }
  urgencyBonus = Math.max(0, Math.min(15, urgencyBonus));

  // Calculate total score
  const totalScore = Math.round(densityScore + timeScore + riskScore + urgencyBonus);

  // Determine priority level
  let priority: PriorityScore["priority"];
  if (totalScore >= 80) priority = "Critical";
  else if (totalScore >= 60) priority = "High";
  else if (totalScore >= 40) priority = "Medium";
  else priority = "Low";

  return {
    requestId: request.id,
    score: totalScore,
    factors: {
      densityScore: Math.round(densityScore),
      timeScore: Math.round(timeScore),
      riskScore: Math.round(riskScore),
      urgencyBonus: Math.round(urgencyBonus),
    },
    priority,
  };
}

/**
 * Get sorted list of requests by priority (highest first)
 */
export function prioritizeRequests(
  requests: WasteRequest[],
  locationClusters?: Map<string, number>
): PriorityScore[] {
  const scored = requests.map(req => {
    const nearby = locationClusters?.get(`${req.sector}-${req.district}`) ?? 0;
    return calculatePriorityScore(req, nearby);
  });

  return scored.sort((a, b) => b.score - a.score);
}

/**
 * Calculate location clusters (areas with multiple reports)
 */
export function calculateLocationClusters(requests: WasteRequest[]): Map<string, number> {
  const clusters = new Map<string, number>();
  
  requests.forEach(req => {
    const key = `${req.sector}-${req.district}`;
    clusters.set(key, (clusters.get(key) ?? 0) + 1);
  });

  return clusters;
}

// Priority color indicators
export const PRIORITY_COLORS = {
  Critical: "bg-red-500 text-white",
  High: "bg-orange-500 text-white",
  Medium: "bg-yellow-500 text-black",
  Low: "bg-green-500 text-white",
};

// Priority icons/labels
export const PRIORITY_LABELS = {
  Critical: "🔴 Critical - Immediate Action",
  High: "🟠 High - Same Day",
  Medium: "🟡 Medium - Within 24h",
  Low: "🟢 Low - Scheduled",
};
