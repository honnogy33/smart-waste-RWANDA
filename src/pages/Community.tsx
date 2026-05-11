import { useState } from "react";
import { Layout } from "@/components/Layout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { 
  Calendar, MapPin, Users, TreePine, Trash2, BookOpen,
  Clock, Trophy, Target, ArrowRight, CheckCircle2,
  AlertTriangle, Sparkles, Leaf, HandHeart, Megaphone,
  ChevronRight
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { CleanlinessMap } from "@/components/CleanlinessMap";
import { 
  UPCOMING_UMUGANDA, ACTIVE_CHALLENGES, SUGGESTED_UMUGANDA_AREAS,
  COMMUNITY_IMPACT, formatEventDate, type UmugandaEvent, type CommunityChallenge 
} from "@/lib/communityEngine";
import { POINTS } from "@/lib/gamificationEngine";

const Community = () => {
  const [activeTab, setActiveTab] = useState("events");
  const [joinedEvents, setJoinedEvents] = useState<string[]>([]);
  const [joinedChallenges, setJoinedChallenges] = useState<string[]>([]);

  const handleJoinEvent = (eventId: string) => {
    setJoinedEvents(prev => [...prev, eventId]);
    toast.success(`Joined Umuganda! +${POINTS.UMUGANDA_PARTICIPATION} points earned`);
  };

  const handleJoinChallenge = (challengeId: string) => {
    setJoinedChallenges(prev => [...prev, challengeId]);
    toast.success("Challenge joined! Let's make an impact together!");
  };

  return (
    <Layout>
      <section className="container py-10">
        {/* Hero */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600 text-white p-8 md:p-12 mb-8">
          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute -left-20 -bottom-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
          
          <div className="relative">
            <div className="flex items-center gap-3 mb-4">
              <span className="px-3 py-1 rounded-full bg-white/20 text-sm">
                🇷🇼 Rwanda's Community Spirit
              </span>
            </div>
            <h1 className="font-display text-4xl md:text-5xl font-bold mb-4">
              Umuganda & Community
            </h1>
            <p className="text-lg opacity-90 max-w-2xl">
              Join hands with your neighbors to keep Rwanda clean. Together we build 
              a sustainable future through community action and monthly Umuganda.
            </p>
            
            {/* Impact Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8">
              <div className="bg-white/20 backdrop-blur rounded-xl p-4 text-center">
                <div className="text-3xl font-bold">{COMMUNITY_IMPACT.totalUmugandas}</div>
                <div className="text-xs opacity-80">Umugandas Held</div>
              </div>
              <div className="bg-white/20 backdrop-blur rounded-xl p-4 text-center">
                <div className="text-3xl font-bold">{COMMUNITY_IMPACT.totalParticipants.toLocaleString()}</div>
                <div className="text-xs opacity-80">Participants</div>
              </div>
              <div className="bg-white/20 backdrop-blur rounded-xl p-4 text-center">
                <div className="text-3xl font-bold">{COMMUNITY_IMPACT.wasteCollected}</div>
                <div className="text-xs opacity-80">Waste Collected</div>
              </div>
              <div className="bg-white/20 backdrop-blur rounded-xl p-4 text-center">
                <div className="text-3xl font-bold">{COMMUNITY_IMPACT.treesPlanted.toLocaleString()}</div>
                <div className="text-xs opacity-80">Trees Planted</div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 lg:max-w-2xl">
            <TabsTrigger value="events" className="gap-2">
              <Calendar className="h-4 w-4" /> Events
            </TabsTrigger>
            <TabsTrigger value="map" className="gap-2">
              <MapPin className="h-4 w-4" /> Cleanliness Map
            </TabsTrigger>
            <TabsTrigger value="challenges" className="gap-2">
              <Trophy className="h-4 w-4" /> Challenges
            </TabsTrigger>
            <TabsTrigger value="impact" className="gap-2">
              <Sparkles className="h-4 w-4" /> Impact
            </TabsTrigger>
          </TabsList>

          {/* Events Tab */}
          <TabsContent value="events" className="space-y-6">
            {/* Upcoming Umuganda */}
            <div className="grid lg:grid-cols-2 gap-6">
              {UPCOMING_UMUGANDA.filter(e => e.status === "upcoming").map((event) => (
                <Card key={event.id} className="p-6 gradient-card border-border/60 overflow-hidden relative">
                  {/* Background decoration */}
                  <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gradient-to-br from-emerald-100 to-teal-100 opacity-50" />
                  
                  <div className="relative">
                    {/* Header */}
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <Badge className={cn(
                          "mb-2",
                          event.focus === "cleanup" && "bg-emerald-100 text-emerald-700",
                          event.focus === "tree_planting" && "bg-green-100 text-green-700",
                          event.focus === "recycling" && "bg-blue-100 text-blue-700",
                          event.focus === "education" && "bg-purple-100 text-purple-700",
                        )}>
                          {event.focus === "cleanup" && <Trash2 className="h-3 w-3 mr-1" />}
                          {event.focus === "tree_planting" && <TreePine className="h-3 w-3 mr-1" />}
                          {event.focus === "recycling" && <Leaf className="h-3 w-3 mr-1" />}
                          {event.focus === "education" && <BookOpen className="h-3 w-3 mr-1" />}
                          {event.focus.replace("_", " ")}
                        </Badge>
                        <h3 className="font-display text-xl font-semibold">{event.title}</h3>
                        <p className="text-muted-foreground text-sm mt-1">{event.description}</p>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold text-emerald-600">
                          {formatEventDate(event.date)}
                        </div>
                      </div>
                    </div>

                    {/* Details */}
                    <div className="grid grid-cols-2 gap-3 mb-4">
                      <div className="flex items-center gap-2 text-sm">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <span>{event.location.sector}, {event.location.district}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <span>{event.time} ({event.duration})</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <HandHeart className="h-4 w-4 text-muted-foreground" />
                        <span>{event.organizer}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <Users className="h-4 w-4 text-muted-foreground" />
                        <span>{event.participants}/{event.maxParticipants} joined</span>
                      </div>
                    </div>

                    {/* Progress */}
                    <div className="mb-4">
                      <Progress 
                        value={(event.participants / event.maxParticipants) * 100} 
                        className="h-2"
                      />
                      <div className="flex justify-between text-xs text-muted-foreground mt-1">
                        <span>{event.maxParticipants - event.participants} spots left</span>
                        <span>+{POINTS.UMUGANDA_PARTICIPATION} points for joining</span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3">
                      <Button 
                        className="flex-1 gradient-eco border-0"
                        disabled={joinedEvents.includes(event.id) || event.participants >= event.maxParticipants}
                        onClick={() => handleJoinEvent(event.id)}
                      >
                        {joinedEvents.includes(event.id) ? (
                          <><CheckCircle2 className="h-4 w-4 mr-2" /> Joined</>
                        ) : event.participants >= event.maxParticipants ? (
                          "Full"
                        ) : (
                          "Join Umuganda"
                        )}
                      </Button>
                      <Button variant="outline">
                        Share
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            {/* Suggested Areas */}
            <Card className="p-6 gradient-card border-border/60">
              <h3 className="font-display text-lg font-semibold mb-4 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-500" /> Areas Needing Umuganda
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                Based on recent waste reports, these areas would benefit most from community cleanup:
              </p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {SUGGESTED_UMUGANDA_AREAS.map((area) => (
                  <div key={area.sector} className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant={area.priority === "high" ? "destructive" : "secondary"}>
                        {area.priority} priority
                      </Badge>
                    </div>
                    <div className="font-semibold">{area.sector}, {area.district}</div>
                    <div className="text-sm text-muted-foreground mt-1">{area.reason}</div>
                    <div className="flex justify-between text-xs text-muted-foreground mt-3">
                      <span>{area.recentReports} recent reports</span>
                      <span>{area.estimatedParticipants} people needed</span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </TabsContent>

          {/* Map Tab */}
          <TabsContent value="map">
            <CleanlinessMap />
          </TabsContent>

          {/* Challenges Tab */}
          <TabsContent value="challenges" className="space-y-6">
            <div className="grid lg:grid-cols-2 gap-6">
              {ACTIVE_CHALLENGES.map((challenge) => (
                <Card key={challenge.id} className="p-6 gradient-card border-border/60">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <Badge className="mb-2">
                        <Target className="h-3 w-3 mr-1" />
                        {challenge.type === "citywide" ? "Kigali-wide" : `${challenge.type} level`}
                      </Badge>
                      <h3 className="font-display text-xl font-semibold">{challenge.title}</h3>
                      <p className="text-sm text-muted-foreground mt-1">{challenge.description}</p>
                    </div>
                  </div>

                  {/* Goal Progress */}
                  <div className="mb-4">
                    <div className="flex justify-between text-sm mb-1">
                      <span className="capitalize">{challenge.goal.metric} progress</span>
                      <span>{challenge.goal.current} / {challenge.goal.target}</span>
                    </div>
                    <Progress 
                      value={(challenge.goal.current / challenge.goal.target) * 100} 
                      className="h-3"
                    />
                  </div>

                  {/* Details */}
                  <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
                    <div className="p-3 rounded-lg bg-accent/50">
                      <div className="text-muted-foreground">Reward</div>
                      <div className="font-medium">{challenge.reward}</div>
                    </div>
                    <div className="p-3 rounded-lg bg-accent/50">
                      <div className="text-muted-foreground">Participants</div>
                      <div className="font-medium flex items-center gap-1">
                        <Users className="h-4 w-4" /> {challenge.participants}
                      </div>
                    </div>
                  </div>

                  {/* Timeline */}
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mb-4">
                    <Calendar className="h-4 w-4" />
                    <span>{new Date(challenge.startDate).toLocaleDateString()} - {new Date(challenge.endDate).toLocaleDateString()}</span>
                  </div>

                  <Button 
                    className="w-full gradient-eco border-0"
                    disabled={joinedChallenges.includes(challenge.id)}
                    onClick={() => handleJoinChallenge(challenge.id)}
                  >
                    {joinedChallenges.includes(challenge.id) ? (
                      <><CheckCircle2 className="h-4 w-4 mr-2" /> Challenge Joined</>
                    ) : (
                      "Join Challenge"
                    )}
                  </Button>
                </Card>
              ))}
            </div>

            {/* Create Event CTA */}
            <Card className="p-6 gradient-card border-border/60 bg-gradient-to-br from-emerald-50 to-teal-50">
              <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-semibold flex items-center gap-2">
                    <Megaphone className="h-5 w-5 text-emerald-600" /> Organize Your Own Umuganda
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    Have an area that needs cleaning? Organize an Umuganda event and invite your community.
                  </p>
                </div>
                <Button className="gradient-eco border-0">
                  Create Event <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </div>
            </Card>
          </TabsContent>

          {/* Impact Tab */}
          <TabsContent value="impact" className="space-y-6">
            {/* Impact Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { icon: Calendar, value: COMMUNITY_IMPACT.totalUmugandas, label: "Umugandas Held", color: "from-emerald-400 to-emerald-600" },
                { icon: Users, value: COMMUNITY_IMPACT.totalParticipants.toLocaleString(), label: "Total Participants", color: "from-blue-400 to-blue-600" },
                { icon: Trash2, value: COMMUNITY_IMPACT.wasteCollected, label: "Waste Collected", color: "from-orange-400 to-orange-600" },
                { icon: TreePine, value: COMMUNITY_IMPACT.treesPlanted.toLocaleString(), label: "Trees Planted", color: "from-green-400 to-green-600" },
              ].map((stat) => (
                <Card key={stat.label} className="p-5 gradient-card border-border/60 text-center">
                  <div className={cn("h-12 w-12 rounded-xl mx-auto mb-3 bg-gradient-to-br flex items-center justify-center text-white", stat.color)}>
                    <stat.icon className="h-6 w-6" />
                  </div>
                  <div className="font-display text-2xl font-bold">{stat.value}</div>
                  <div className="text-sm text-muted-foreground">{stat.label}</div>
                </Card>
              ))}
            </div>

            {/* Your Impact */}
            <Card className="p-6 gradient-card border-border/60">
              <h3 className="font-display text-lg font-semibold mb-4">Your Community Impact</h3>
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
                  <div className="text-3xl mb-2">🌱</div>
                  <div className="font-semibold">3 Umugandas</div>
                  <div className="text-xs text-muted-foreground">You've participated in</div>
                </div>
                <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-center">
                  <div className="text-3xl mb-2">🤝</div>
                  <div className="font-semibold">12 Hours</div>
                  <div className="text-xs text-muted-foreground">Total volunteer time</div>
                </div>
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-center">
                  <div className="text-3xl mb-2">🏆</div>
                  <div className="font-semibold">Top 10%</div>
                  <div className="text-xs text-muted-foreground">Community contributor</div>
                </div>
              </div>
            </Card>

            {/* Cleanest Sectors */}
            <Card className="p-6 gradient-card border-border/60">
              <h3 className="font-display text-lg font-semibold mb-4 flex items-center gap-2">
                <Trophy className="h-5 w-5 text-yellow-500" /> Cleanest Sectors This Month
              </h3>
              <div className="space-y-3">
                {[
                  { sector: "Muhoza, Musanze", score: 95, trend: "up" },
                  { sector: "Kimironko, Gasabo", score: 92, trend: "up" },
                  { sector: "Kagarama, Kicukiro", score: 91, trend: "up" },
                  { sector: "Tumba, Huye", score: 89, trend: "up" },
                  { sector: "Remera, Gasabo", score: 88, trend: "stable" },
                ].map((item, i) => (
                  <div key={item.sector} className="flex items-center gap-4 p-3 rounded-xl bg-accent/50">
                    <div className={cn(
                      "h-10 w-10 rounded-lg flex items-center justify-center font-bold",
                      i === 0 ? "bg-yellow-400 text-yellow-900" :
                      i === 1 ? "bg-gray-300 text-gray-700" :
                      i === 2 ? "bg-amber-600 text-white" :
                      "bg-muted text-muted-foreground"
                    )}>
                      #{i + 1}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium">{item.sector}</div>
                      <div className="text-xs text-muted-foreground">
                        {item.trend === "up" ? "📈 Improving" : "➡️ Stable"}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-display text-xl font-bold text-emerald-600">{item.score}</div>
                      <div className="text-xs text-muted-foreground">clean score</div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </section>
    </Layout>
  );
};

export default Community;
