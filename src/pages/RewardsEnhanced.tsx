import { useState } from "react";
import { Layout } from "@/components/Layout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { 
  Award, Gift, Trophy, Sparkles, Users, Star, 
  Flame, Share2, TreePine, Medal, Target,
  Crown, Gem, Leaf, Zap
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { cn } from "@/lib/utils";
import { 
  BADGES, REWARDS, POINTS, getCurrentTier, 
  generateMockLeaderboard, type Badge as BadgeType, type Reward 
} from "@/lib/gamificationEngine";
import { toast } from "sonner";

// Enhanced Rewards Page Component
const RewardsEnhanced = () => {
  const { user, requests } = useAppStore();
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedReward, setSelectedReward] = useState<Reward | null>(null);
  
  // Calculate user stats
  const points = user?.ecoPoints ?? 120;
  const tier = getCurrentTier(points);
  const progress = tier.nextThreshold 
    ? Math.min(100, (points / tier.nextThreshold) * 100) 
    : 100;
  
  const totalReports = requests.length;
  const currentStreak = 5; // Simulated - would come from user data
  const referrals = 2; // Simulated
  
  // Calculate earned badges
  const earnedBadges = BADGES.filter(badge => {
    switch (badge.type) {
      case "points": return points >= badge.requirement;
      case "reports": return totalReports >= badge.requirement;
      case "streak": return currentStreak >= badge.requirement;
      case "referrals": return referrals >= badge.requirement;
    }
  });
  
  const leaderboard = generateMockLeaderboard();
  const userRank = leaderboard.findIndex(e => e.userId === user?.id) + 1 || 99;

  return (
    <Layout>
      <section className="container py-10">
        {/* Hero Section */}
        <div className="relative overflow-hidden rounded-3xl gradient-eco text-primary-foreground p-8 md:p-12 mb-8">
          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute -left-20 -bottom-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
          
          <div className="relative grid md:grid-cols-2 gap-8 items-center">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-sm mb-4">
                <Crown className="h-4 w-4" />
                <span>{tier.name} Tier</span>
              </div>
              <h1 className="font-display text-4xl md:text-5xl font-bold mb-2">
                {points.toLocaleString()}
              </h1>
              <p className="text-lg opacity-90 mb-4">Eco Points Earned</p>
              
              {tier.nextThreshold && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Progress to next tier</span>
                    <span>{tier.nextThreshold - points} pts needed</span>
                  </div>
                  <Progress value={progress} className="h-3 bg-white/30" />
                </div>
              )}
              
              <div className="flex gap-4 mt-6">
                <div className="text-center">
                  <div className="text-2xl font-bold">{totalReports}</div>
                  <div className="text-xs opacity-80">Reports</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold">{currentStreak}</div>
                  <div className="text-xs opacity-80">Day Streak</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold">{earnedBadges.length}</div>
                  <div className="text-xs opacity-80">Badges</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold">#{userRank}</div>
                  <div className="text-xs opacity-80">Rank</div>
                </div>
              </div>
            </div>
            
            <div className="hidden md:flex justify-center">
              <div className="relative">
                <div className="h-48 w-48 rounded-full bg-white/20 flex items-center justify-center">
                  <div className="h-40 w-40 rounded-full bg-white/30 flex items-center justify-center">
                    <div className="h-32 w-32 rounded-full bg-white flex items-center justify-center">
                      <span className="text-6xl">{earnedBadges[earnedBadges.length - 1]?.icon || "🌱"}</span>
                    </div>
                  </div>
                </div>
                {earnedBadges.length >= 5 && (
                  <div className="absolute -top-2 -right-2 h-12 w-12 rounded-full bg-yellow-400 flex items-center justify-center text-xl">
                    ⭐
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Tabs Navigation */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 lg:max-w-2xl">
            <TabsTrigger value="overview" className="gap-2">
              <Star className="h-4 w-4" /> Overview
            </TabsTrigger>
            <TabsTrigger value="badges" className="gap-2">
              <Medal className="h-4 w-4" /> Badges ({earnedBadges.length})
            </TabsTrigger>
            <TabsTrigger value="rewards" className="gap-2">
              <Gift className="h-4 w-4" /> Rewards
            </TabsTrigger>
            <TabsTrigger value="leaderboard" className="gap-2">
              <Trophy className="h-4 w-4" /> Leaderboard
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Quick Actions */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="p-4 gradient-card border-border/60 hover:shadow-soft transition-smooth cursor-pointer group">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-white group-hover:scale-110 transition-transform">
                    <Leaf className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="font-semibold">Report Waste</div>
                    <div className="text-xs text-muted-foreground">+{POINTS.SUBMIT_REPORT} points</div>
                  </div>
                </div>
              </Card>
              
              <Card className="p-4 gradient-card border-border/60 hover:shadow-soft transition-smooth cursor-pointer group">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center text-white group-hover:scale-110 transition-transform">
                    <Flame className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="font-semibold">Keep Streak</div>
                    <div className="text-xs text-muted-foreground">+{POINTS.STREAK_BONUS}/day bonus</div>
                  </div>
                </div>
              </Card>
              
              <Card className="p-4 gradient-card border-border/60 hover:shadow-soft transition-smooth cursor-pointer group">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white group-hover:scale-110 transition-transform">
                    <Share2 className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="font-semibold">Refer Friends</div>
                    <div className="text-xs text-muted-foreground">+{POINTS.REFERRAL} points each</div>
                  </div>
                </div>
              </Card>
              
              <Card className="p-4 gradient-card border-border/60 hover:shadow-soft transition-smooth cursor-pointer group">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-purple-400 to-purple-600 flex items-center justify-center text-white group-hover:scale-110 transition-transform">
                    <TreePine className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="font-semibold">Join Umuganda</div>
                    <div className="text-xs text-muted-foreground">+{POINTS.UMUGANDA_PARTICIPATION} points</div>
                  </div>
                </div>
              </Card>
            </div>

            {/* Recent Badges */}
            <Card className="p-6 gradient-card border-border/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-lg font-semibold flex items-center gap-2">
                  <Award className="h-5 w-5 text-primary" /> Recently Earned
                </h3>
                <Button variant="ghost" size="sm" onClick={() => setActiveTab("badges")}>
                  View All
                </Button>
              </div>
              <div className="flex flex-wrap gap-3">
                {earnedBadges.slice(-6).map((badge) => (
                  <div
                    key={badge.id}
                    className={cn(
                      "px-4 py-3 rounded-xl bg-gradient-to-r text-white font-medium flex items-center gap-2",
                      badge.color
                    )}
                  >
                    <span className="text-xl">{badge.icon}</span>
                    <div>
                      <div className="text-sm font-semibold">{badge.name}</div>
                      <div className="text-xs opacity-90">{badge.description}</div>
                    </div>
                  </div>
                ))}
                {earnedBadges.length === 0 && (
                  <div className="text-muted-foreground text-center py-4 w-full">
                    Start reporting to earn your first badge! 🌱
                  </div>
                )}
              </div>
            </Card>

            {/* Leaderboard Preview */}
            <Card className="p-6 gradient-card border-border/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-lg font-semibold flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-primary" /> Top Contributors
                </h3>
                <Button variant="ghost" size="sm" onClick={() => setActiveTab("leaderboard")}>
                  Full Leaderboard
                </Button>
              </div>
              <div className="space-y-2">
                {leaderboard.slice(0, 5).map((entry) => (
                  <div
                    key={entry.userId}
                    className={cn(
                      "flex items-center gap-3 p-3 rounded-xl",
                      entry.userId === user?.id ? "bg-primary/10 border border-primary/20" : "bg-accent/50"
                    )}
                  >
                    <div className={cn(
                      "h-8 w-8 rounded-lg flex items-center justify-center font-bold text-sm",
                      entry.rank === 1 ? "bg-yellow-400 text-yellow-900" :
                      entry.rank === 2 ? "bg-gray-300 text-gray-700" :
                      entry.rank === 3 ? "bg-amber-600 text-white" :
                      "bg-muted text-muted-foreground"
                    )}>
                      {entry.rank}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium flex items-center gap-2">
                        {entry.fullName}
                        {entry.userId === user?.id && (
                          <Badge variant="secondary" className="text-xs">You</Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">{entry.tier}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold">{entry.points.toLocaleString()}</div>
                      <div className="text-xs text-muted-foreground">pts</div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </TabsContent>

          {/* Badges Tab */}
          <TabsContent value="badges" className="space-y-6">
            <Card className="p-6 gradient-card border-border/60">
              <h3 className="font-display text-lg font-semibold mb-4 flex items-center gap-2">
                <Medal className="h-5 w-5 text-primary" /> All Badges ({earnedBadges.length}/{BADGES.length})
              </h3>
              
              {/* Points Badges */}
              <div className="mb-6">
                <h4 className="text-sm font-medium text-muted-foreground mb-3">Points Milestones</h4>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {BADGES.filter(b => b.type === "points").map((badge) => {
                    const earned = points >= badge.requirement;
                    return (
                      <div
                        key={badge.id}
                        className={cn(
                          "p-4 rounded-xl border-2 transition-smooth",
                          earned
                            ? "border-transparent bg-gradient-to-r text-white"
                            : "border-border bg-card opacity-60 grayscale",
                          earned && badge.color
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <span className="text-3xl">{badge.icon}</span>
                          <div>
                            <div className="font-semibold">{badge.name}</div>
                            <div className="text-xs opacity-90">{badge.description}</div>
                            {!earned && (
                              <div className="text-xs mt-1">
                                {badge.requirement - points} more points needed
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Report Badges */}
              <div className="mb-6">
                <h4 className="text-sm font-medium text-muted-foreground mb-3">Reporting Achievements</h4>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {BADGES.filter(b => b.type === "reports").map((badge) => {
                    const earned = totalReports >= badge.requirement;
                    return (
                      <div
                        key={badge.id}
                        className={cn(
                          "p-4 rounded-xl border-2 transition-smooth",
                          earned
                            ? "border-transparent bg-gradient-to-r text-white"
                            : "border-border bg-card opacity-60 grayscale",
                          earned && badge.color
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <span className="text-3xl">{badge.icon}</span>
                          <div>
                            <div className="font-semibold">{badge.name}</div>
                            <div className="text-xs opacity-90">{badge.description}</div>
                            {!earned && (
                              <div className="text-xs mt-1">
                                {badge.requirement - totalReports} more reports needed
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Streak Badges */}
              <div className="mb-6">
                <h4 className="text-sm font-medium text-muted-foreground mb-3">Streak Master</h4>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {BADGES.filter(b => b.type === "streak").map((badge) => {
                    const earned = currentStreak >= badge.requirement;
                    return (
                      <div
                        key={badge.id}
                        className={cn(
                          "p-4 rounded-xl border-2 transition-smooth",
                          earned
                            ? "border-transparent bg-gradient-to-r text-white"
                            : "border-border bg-card opacity-60 grayscale",
                          earned && badge.color
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <span className="text-3xl">{badge.icon}</span>
                          <div>
                            <div className="font-semibold">{badge.name}</div>
                            <div className="text-xs opacity-90">{badge.description}</div>
                            {!earned && (
                              <div className="text-xs mt-1">
                                {badge.requirement - currentStreak} more days needed
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Referral Badges */}
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-3">Community Builder</h4>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {BADGES.filter(b => b.type === "referrals").map((badge) => {
                    const earned = referrals >= badge.requirement;
                    return (
                      <div
                        key={badge.id}
                        className={cn(
                          "p-4 rounded-xl border-2 transition-smooth",
                          earned
                            ? "border-transparent bg-gradient-to-r text-white"
                            : "border-border bg-card opacity-60 grayscale",
                          earned && badge.color
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <span className="text-3xl">{badge.icon}</span>
                          <div>
                            <div className="font-semibold">{badge.name}</div>
                            <div className="text-xs opacity-90">{badge.description}</div>
                            {!earned && (
                              <div className="text-xs mt-1">
                                {badge.requirement - referrals} more referrals needed
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Card>
          </TabsContent>

          {/* Rewards Tab */}
          <TabsContent value="rewards" className="space-y-6">
            <Card className="p-6 gradient-card border-border/60">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="font-display text-lg font-semibold flex items-center gap-2">
                    <Gift className="h-5 w-5 text-primary" /> Redeem Rewards
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    You have <span className="font-bold text-foreground">{points}</span> points available
                  </p>
                </div>
              </div>

              {/* Reward Categories */}
              <div className="space-y-6">
                {/* Airtime */}
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                    <Zap className="h-4 w-4" /> Airtime Rewards
                  </h4>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {REWARDS.filter(r => r.category === "airtime").map((reward) => (
                      <div
                        key={reward.id}
                        className={cn(
                          "p-4 rounded-xl border-2 transition-smooth",
                          points >= reward.pointsCost
                            ? "border-border hover:border-primary hover:shadow-soft cursor-pointer"
                            : "border-border opacity-50"
                        )}
                        onClick={() => points >= reward.pointsCost && setSelectedReward(reward)}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <span className="text-3xl">{reward.icon}</span>
                          <Badge variant={points >= reward.pointsCost ? "default" : "secondary"}>
                            {reward.pointsCost} pts
                          </Badge>
                        </div>
                        <div className="font-semibold">{reward.name}</div>
                        <div className="text-xs text-muted-foreground">{reward.description}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Merchandise */}
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                    <Gem className="h-4 w-4" /> Eco Merchandise
                  </h4>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {REWARDS.filter(r => r.category === "merchandise").map((reward) => (
                      <div
                        key={reward.id}
                        className={cn(
                          "p-4 rounded-xl border-2 transition-smooth",
                          points >= reward.pointsCost
                            ? "border-border hover:border-primary hover:shadow-soft cursor-pointer"
                            : "border-border opacity-50"
                        )}
                        onClick={() => points >= reward.pointsCost && setSelectedReward(reward)}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <span className="text-3xl">{reward.icon}</span>
                          <Badge variant={points >= reward.pointsCost ? "default" : "secondary"}>
                            {reward.pointsCost} pts
                          </Badge>
                        </div>
                        <div className="font-semibold">{reward.name}</div>
                        <div className="text-xs text-muted-foreground">{reward.description}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Services */}
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                    <Target className="h-4 w-4" /> Services
                  </h4>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {REWARDS.filter(r => r.category === "service").map((reward) => (
                      <div
                        key={reward.id}
                        className={cn(
                          "p-4 rounded-xl border-2 transition-smooth",
                          points >= reward.pointsCost
                            ? "border-border hover:border-primary hover:shadow-soft cursor-pointer"
                            : "border-border opacity-50"
                        )}
                        onClick={() => points >= reward.pointsCost && setSelectedReward(reward)}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <span className="text-3xl">{reward.icon}</span>
                          <Badge variant={points >= reward.pointsCost ? "default" : "secondary"}>
                            {reward.pointsCost} pts
                          </Badge>
                        </div>
                        <div className="font-semibold">{reward.name}</div>
                        <div className="text-xs text-muted-foreground">{reward.description}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Redeem Dialog */}
              {selectedReward && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                  <Card className="p-6 max-w-md w-full">
                    <div className="text-center">
                      <span className="text-6xl">{selectedReward.icon}</span>
                      <h4 className="font-display text-xl font-semibold mt-4">{selectedReward.name}</h4>
                      <p className="text-muted-foreground mt-1">{selectedReward.description}</p>
                      <div className="mt-4 p-3 bg-accent rounded-lg">
                        <div className="text-sm text-muted-foreground">Cost</div>
                        <div className="font-semibold text-lg">{selectedReward.pointsCost} points</div>
                      </div>
                      <div className="flex gap-3 mt-6">
                        <Button
                          variant="outline"
                          className="flex-1"
                          onClick={() => setSelectedReward(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          className="flex-1 gradient-eco border-0"
                          onClick={() => {
                            toast.success(`Redeemed ${selectedReward.name}! Check your phone/SMS.`);
                            setSelectedReward(null);
                          }}
                        >
                          Confirm Redeem
                        </Button>
                      </div>
                    </div>
                  </Card>
                </div>
              )}
            </Card>
          </TabsContent>

          {/* Leaderboard Tab */}
          <TabsContent value="leaderboard" className="space-y-6">
            <Card className="p-6 gradient-card border-border/60">
              <h3 className="font-display text-lg font-semibold mb-4 flex items-center gap-2">
                <Trophy className="h-5 w-5 text-primary" /> Global Leaderboard
              </h3>
              
              <div className="space-y-2">
                {leaderboard.map((entry) => (
                  <div
                    key={entry.userId}
                    className={cn(
                      "flex items-center gap-4 p-4 rounded-xl",
                      entry.userId === user?.id 
                        ? "bg-primary/10 border-2 border-primary/20" 
                        : "bg-accent/50",
                      entry.rank <= 3 && "bg-gradient-to-r from-yellow-50 to-amber-50 border border-yellow-200"
                    )}
                  >
                    {/* Rank */}
                    <div className={cn(
                      "h-12 w-12 rounded-xl flex items-center justify-center font-bold",
                      entry.rank === 1 ? "bg-yellow-400 text-yellow-900 text-xl" :
                      entry.rank === 2 ? "bg-gray-300 text-gray-700 text-lg" :
                      entry.rank === 3 ? "bg-amber-600 text-white text-lg" :
                      "bg-muted text-muted-foreground"
                    )}>
                      {entry.rank === 1 ? "👑" : entry.rank === 2 ? "🥈" : entry.rank === 3 ? "🥉" : entry.rank}
                    </div>
                    
                    {/* User Info */}
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{entry.fullName}</span>
                        {entry.userId === user?.id && (
                          <Badge variant="default" className="text-xs">You</Badge>
                        )}
                        <Badge variant="outline" className="text-xs bg-gradient-to-r from-emerald-400 to-teal-500 text-white border-0">
                          {entry.tier}
                        </Badge>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {entry.reports} reports • {entry.badgeCount} badges
                      </div>
                    </div>
                    
                    {/* Points */}
                    <div className="text-right">
                      <div className="font-display text-2xl font-bold">{entry.points.toLocaleString()}</div>
                      <div className="text-xs text-muted-foreground">eco points</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Your Rank */}
              <div className="mt-6 p-4 bg-gradient-to-r from-emerald-50 to-teal-50 rounded-xl border border-emerald-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Users className="h-5 w-5 text-emerald-600" />
                    <div>
                      <div className="font-semibold">Your Ranking</div>
                      <div className="text-sm text-muted-foreground">
                        You're in the top {((userRank / leaderboard.length) * 100).toFixed(0)}% of contributors!
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-3xl font-bold text-emerald-600">#{userRank}</div>
                    <div className="text-xs text-muted-foreground">out of {leaderboard.length * 10}+ users</div>
                  </div>
                </div>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </section>
    </Layout>
  );
};

export default RewardsEnhanced;
