import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MapPin, Info, Filter, ArrowUpRight, ArrowDownRight, Minus, Users, Trash2, TreePine, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SECTOR_CLEANLINESS_SCORES, UPCOMING_UMUGANDA, SUGGESTED_UMUGANDA_AREAS, getCleanlinessColor, getCleanlinessBg, getTrendIcon, formatEventDate, type SectorScore, type UmugandaEvent } from "@/lib/communityEngine";
import { useAppStore } from "@/store/useAppStore";
import { prioritizeRequests, calculateLocationClusters, type PriorityScore } from "@/lib/priorityEngine";

interface MapPoint {
  x: number;
  y: number;
  sector: string;
  district: string;
  score: number;
  trend: SectorScore["trend"];
  reports: number;
  priority?: PriorityScore;
}

// Simplified SVG map coordinates for Kigali districts
const MAP_COORDS: Record<string, { x: number; y: number; sectors: Record<string, { x: number; y: number }> }> = {
  Gasabo: { x: 200, y: 100, sectors: {
    Kimironko: { x: 220, y: 80 },
    Remera: { x: 250, y: 120 },
    Kacyiru: { x: 180, y: 100 },
    Kinyinya: { x: 200, y: 60 },
  }},
  Nyarugenge: { x: 150, y: 200, sectors: {
    Nyamirambo: { x: 140, y: 220 },
    Kimisagara: { x: 130, y: 190 },
    Gitega: { x: 160, y: 210 },
    Muhima: { x: 170, y: 180 },
  }},
  Kicukiro: { x: 280, y: 220, sectors: {
    Niboye: { x: 290, y: 210 },
    Kanombe: { x: 320, y: 230 },
    Gatenga: { x: 270, y: 240 },
    Kagarama: { x: 300, y: 260 },
  }},
};

export const CleanlinessMap = () => {
  const { requests, user } = useAppStore();
  const [filter, setFilter] = useState<"all" | "clean" | "needs_attention" | "events">("all");
  const [selectedSector, setSelectedSector] = useState<string | null>(null);
  const [hoveredPoint, setHoveredPoint] = useState<MapPoint | null>(null);

  // Calculate priority scores and clusters
  const { priorityScores, clusters, mapPoints } = useMemo(() => {
    const clusters = calculateLocationClusters(requests);
    const priorityScores = prioritizeRequests(requests, clusters);
    
    // Create map points from sector scores
    const mapPoints: MapPoint[] = SECTOR_CLEANLINESS_SCORES.map((score) => {
      const district = MAP_COORDS[score.district];
      const sector = district?.sectors[score.sector];
      const priority = priorityScores.find(p => 
        requests.find(r => r.id === p.requestId)?.sector === score.sector
      );
      
      return {
        x: sector?.x ?? district?.x ?? 200,
        y: sector?.y ?? district?.y ?? 150,
        sector: score.sector,
        district: score.district,
        score: score.score,
        trend: score.trend,
        reports: clusters.get(`${score.sector}-${score.district}`) ?? 0,
        priority,
      };
    });

    return { priorityScores, clusters, mapPoints };
  }, [requests]);

  const filteredPoints = useMemo(() => {
    switch (filter) {
      case "clean":
        return mapPoints.filter(p => p.score >= 85);
      case "needs_attention":
        return mapPoints.filter(p => p.score < 80 || p.priority?.priority === "High" || p.priority?.priority === "Critical");
      case "events":
        return mapPoints; // Show all but highlight events
      default:
        return mapPoints;
    }
  }, [mapPoints, filter]);

  const upcomingEvents = UPCOMING_UMUGANDA.filter(e => e.status === "upcoming");
  const suggestedAreas = SUGGESTED_UMUGANDA_AREAS;

  return (
    <Card className="p-6 shadow-soft border-border/60 gradient-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="font-display text-lg font-semibold flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            Public Cleanliness Map
          </h3>
          <p className="text-sm text-muted-foreground">Live sector scores and upcoming Umuganda events</p>
        </div>
        
        <div className="flex gap-2">
          <Button
            size="sm"
            variant={filter === "all" ? "default" : "outline"}
            onClick={() => setFilter("all")}
            className={filter === "all" ? "gradient-eco border-0" : ""}
          >
            All
          </Button>
          <Button
            size="sm"
            variant={filter === "clean" ? "default" : "outline"}
            onClick={() => setFilter("clean")}
            className={filter === "clean" ? "gradient-eco border-0" : ""}
          >
            Clean
          </Button>
          <Button
            size="sm"
            variant={filter === "needs_attention" ? "default" : "outline"}
            onClick={() => setFilter("needs_attention")}
            className={filter === "needs_attention" ? "bg-orange-500 hover:bg-orange-600" : ""}
          >
            Needs Attention
          </Button>
          <Button
            size="sm"
            variant={filter === "events" ? "default" : "outline"}
            onClick={() => setFilter("events")}
            className={filter === "events" ? "bg-blue-500 hover:bg-blue-600" : ""}
          >
            <Calendar className="h-4 w-4 mr-1" /> Events
          </Button>
        </div>
      </div>

      {/* Interactive SVG Map */}
      <div className="relative aspect-video bg-gradient-to-br from-emerald-50 via-teal-50 to-sky-50 rounded-2xl border border-border/60 overflow-hidden">
        {/* Background pattern */}
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">
          {/* Grid lines */}
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(0,0,0,0.05)" strokeWidth="0.5"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
          
          {/* Kigali boundary (simplified) */}
          <path
            d="M 100,150 Q 120,80 200,60 Q 280,80 320,150 Q 340,220 280,280 Q 200,300 120,280 Q 80,220 100,150"
            fill="none"
            stroke="rgba(0,0,0,0.1)"
            strokeWidth="2"
            strokeDasharray="5,5"
          />

          {/* District boundaries */}
          <g stroke="rgba(0,0,0,0.15)" strokeWidth="1" fill="none">
            <path d="M 180,100 L 180,200" /> {/* Gasabo/Nyarugenge */}
            <path d="M 200,180 L 280,220" /> {/* Nyarugenge/Kicukiro */}
            <path d="M 250,150 L 250,250" /> {/* Gasabo/Kicukiro */}
          </g>

          {/* District labels */}
          <g className="text-xs font-medium fill-muted-foreground">
            <text x="210" y="95" textAnchor="middle">Gasabo</text>
            <text x="150" y="195" textAnchor="middle">Nyarugenge</text>
            <text x="290" y="230" textAnchor="middle">Kicukiro</text>
          </g>

          {/* Sector points with scores */}
          {mapPoints.map((point) => {
            const isFiltered = filteredPoints.some(p => p.sector === point.sector);
            const isSelected = selectedSector === point.sector;
            const radius = 15 + (point.reports * 2); // Size based on report count
            
            return (
              <g
                key={point.sector}
                className={cn("cursor-pointer transition-all duration-300", isFiltered ? "opacity-100" : "opacity-30")}
                onClick={() => setSelectedSector(isSelected ? null : point.sector)}
                onMouseEnter={() => setHoveredPoint(point)}
                onMouseLeave={() => setHoveredPoint(null)}
              >
                {/* Pulse animation for needs attention */}
                {(point.score < 75 || point.priority?.priority === "Critical") && (
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r={radius + 8}
                    fill="none"
                    stroke="red"
                    strokeWidth="2"
                    opacity="0.5"
                  >
                    <animate
                      attributeName="r"
                      values={`${radius + 4};${radius + 12};${radius + 4}`}
                      dur="2s"
                      repeatCount="indefinite"
                    />
                    <animate
                      attributeName="opacity"
                      values="0.5;0;0.5"
                      dur="2s"
                      repeatCount="indefinite"
                    />
                  </circle>
                )}
                
                {/* Main circle */}
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={radius}
                  className={cn(getCleanlinessBg(point.score), isSelected && "stroke-2 stroke-primary")}
                  opacity="0.8"
                />
                
                {/* Score text */}
                <text
                  x={point.x}
                  y={point.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="fill-white text-xs font-bold"
                  dy="0.3em"
                >
                  {point.score}
                </text>
                
                {/* Trend indicator */}
                <text
                  x={point.x + radius + 8}
                  y={point.y - 5}
                  className="text-xs"
                >
                  {getTrendIcon(point.trend)}
                </text>
                
                {/* Sector name */}
                <text
                  x={point.x}
                  y={point.y + radius + 15}
                  textAnchor="middle"
                  className="fill-foreground text-xs font-medium"
                >
                  {point.sector}
                </text>
              </g>
            );
          })}

          {/* Event markers */}
          {filter !== "needs_attention" && upcomingEvents.map((event) => {
            const district = MAP_COORDS[event.location.district];
            const baseX = district?.x ?? 200;
            const baseY = district?.y ?? 150;
            // Offset based on focus type
            const offsetX = event.focus === "cleanup" ? 30 : event.focus === "tree_planting" ? -30 : 0;
            const offsetY = event.focus === "education" ? 20 : -20;
            
            return (
              <g
                key={event.id}
                className="cursor-pointer hover:scale-110 transition-transform"
                onClick={() => setSelectedSector(event.location.sector)}
              >
                <rect
                  x={baseX + offsetX - 25}
                  y={baseY + offsetY - 10}
                  width="50"
                  height="20"
                  rx="4"
                  className="fill-blue-500"
                  opacity="0.9"
                />
                <text
                  x={baseX + offsetX}
                  y={baseY + offsetY + 4}
                  textAnchor="middle"
                  className="fill-white text-[8px] font-semibold"
                >
                  UMUGANDA
                </text>
                <circle
                  cx={baseX + offsetX}
                  cy={baseY + offsetY - 15}
                  r="8"
                  className="fill-blue-600"
                />
                <text
                  x={baseX + offsetX}
                  y={baseY + offsetY - 12}
                  textAnchor="middle"
                  className="fill-white text-xs"
                >
                  {event.focus === "tree_planting" ? "🌳" : event.focus === "cleanup" ? "🧹" : "📚"}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Hover tooltip */}
        {hoveredPoint && !selectedSector && (
          <div className="absolute top-4 left-4 bg-card border border-border shadow-lg rounded-xl p-3 text-sm max-w-xs z-10">
            <div className="flex items-center gap-2 mb-1">
              <span className={cn("h-3 w-3 rounded-full", getCleanlinessBg(hoveredPoint.score))} />
              <span className="font-semibold">{hoveredPoint.sector}, {hoveredPoint.district}</span>
            </div>
            <div className="space-y-1 text-muted-foreground text-xs">
              <div className="flex justify-between">
                <span>Cleanliness Score:</span>
                <span className={cn("font-medium", getCleanlinessColor(hoveredPoint.score))}>
                  {hoveredPoint.score}/100
                </span>
              </div>
              <div className="flex justify-between">
                <span>Trend:</span>
                <span>{getTrendIcon(hoveredPoint.trend)} {hoveredPoint.trend}</span>
              </div>
              <div className="flex justify-between">
                <span>Active Reports:</span>
                <span className="font-medium">{hoveredPoint.reports}</span>
              </div>
              {hoveredPoint.priority && (
                <div className="flex justify-between">
                  <span>Priority:</span>
                  <span className={cn(
                    "px-1.5 py-0.5 rounded text-[10px] font-medium",
                    hoveredPoint.priority.priority === "Critical" && "bg-red-100 text-red-700",
                    hoveredPoint.priority.priority === "High" && "bg-orange-100 text-orange-700",
                    hoveredPoint.priority.priority === "Medium" && "bg-yellow-100 text-yellow-700",
                  )}>
                    {hoveredPoint.priority.priority}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Legend */}
        <div className="absolute bottom-4 right-4 bg-card/90 backdrop-blur border border-border rounded-xl p-3 text-xs space-y-2">
          <div className="font-medium mb-2">Cleanliness Score</div>
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-emerald-500" />
            <span>90-100 (Excellent)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-teal-500" />
            <span>80-89 (Good)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-yellow-500" />
            <span>70-79 (Fair)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-orange-500" />
            <span>60-69 (Needs Work)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-red-500" />
            <span>&lt;60 (Critical)</span>
          </div>
          <div className="pt-1 border-t border-border">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-blue-500" />
              <span>Umuganda Event</span>
            </div>
          </div>
        </div>
      </div>

      {/* Selected Sector Details */}
      {selectedSector && (
        <div className="mt-6 p-4 bg-accent/50 rounded-xl border border-border/60">
          <div className="flex items-center justify-between mb-3">
            <h4 className="font-semibold">{selectedSector} Details</h4>
            <Button size="sm" variant="ghost" onClick={() => setSelectedSector(null)}>
              Close
            </Button>
          </div>
          
          <div className="grid sm:grid-cols-3 gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">Upcoming Umuganda</span>
              {upcomingEvents
                .filter(e => e.location.sector === selectedSector)
                .map(event => (
                  <div key={event.id} className="mt-1 p-2 bg-card rounded-lg border border-border/60">
                    <div className="font-medium">{event.title}</div>
                    <div className="text-xs text-muted-foreground">{formatEventDate(event.date)}</div>
                    <Badge variant="outline" className="mt-1 text-xs">
                      {event.participants}/{event.maxParticipants} joined
                    </Badge>
                  </div>
                ))}
              {upcomingEvents.filter(e => e.location.sector === selectedSector).length === 0 && (
                <div className="mt-1 text-muted-foreground">No events scheduled</div>
              )}
            </div>
            
            <div>
              <span className="text-muted-foreground">Suggested Actions</span>
              {suggestedAreas
                .filter(a => a.sector === selectedSector)
                .map(area => (
                  <div key={area.sector} className="mt-1 p-2 bg-red-50 rounded-lg border border-red-200">
                    <div className="font-medium text-red-700">{area.reason}</div>
                    <div className="text-xs text-red-600">Priority: {area.priority}</div>
                  </div>
                ))}
              {suggestedAreas.filter(a => a.sector === selectedSector).length === 0 && (
                <div className="mt-1 text-emerald-600">No urgent issues reported</div>
              )}
            </div>
            
            <div>
              <span className="text-muted-foreground">Quick Report</span>
              <Button size="sm" className="mt-1 w-full gradient-eco border-0">
                <Trash2 className="h-4 w-4 mr-1" /> Report Waste Here
              </Button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
};

export default CleanlinessMap;
