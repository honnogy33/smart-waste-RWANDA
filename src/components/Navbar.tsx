import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Bell, Building2, LayoutDashboard, LogOut, Menu, Mic, Moon, Recycle, Shield, Smartphone, Sparkles, Sun, X, Languages } from "lucide-react";
import { useState } from "react";
import { useAppStore } from "@/store/useAppStore";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "@/components/ThemeProvider";
import { useI18n, useT } from "@/i18n";

export const Navbar = () => {
  const [open, setOpen] = useState(false);
  const { user, isAuthed, logout, notifications, markAllRead, role } = useAppStore();
  const { theme, toggle, set: setTheme } = useTheme();
  const { lang, setLang } = useI18n();
  const t = useT();
  const navigate = useNavigate();
  const loc = useLocation();
  const unread = notifications.filter((n) => !n.read).length;

  const links = [
    { to: "/", label: t("nav.home"), show: true },
    { to: "/report", label: t("nav.report"), show: true },
    { to: "/community", label: "Community", show: true },
    { to: "/schedule", label: t("nav.schedule"), show: true },
    { to: "/dashboard", label: t("nav.dashboard"), show: isAuthed },
    { to: "/rewards", label: t("nav.rewards"), show: isAuthed },
    { to: "/ussd", label: t("nav.ussd"), show: true },
    { to: "/company", label: t("nav.company"), show: role === "company" || role === "admin" },
    { to: "/admin", label: t("nav.admin"), show: role === "admin" },
  ].filter((l) => l.show);

  return (
    <header className="sticky top-0 z-50 glass border-b border-border/60">
      <div className="container flex h-16 items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2 font-display font-bold text-lg">
          <span className="grid h-9 w-9 place-items-center rounded-xl gradient-eco shadow-soft">
            <Recycle className="h-5 w-5 text-primary-foreground" />
          </span>
          <span className="hidden sm:inline">Smart Waste <span className="text-gradient">Rwanda</span></span>
        </Link>

        <nav className="hidden lg:flex items-center gap-1">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to === "/"}
              className={({ isActive }) => cn(
                "px-3 py-2 rounded-lg text-sm font-medium transition-smooth",
                isActive ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
              )}>{l.label}</NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" title={t("common.language")}>
                <Languages className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setLang("en")}>{lang === "en" ? "✓ " : ""}English</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setLang("rw")}>{lang === "rw" ? "✓ " : ""}Kinyarwanda</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                variant="ghost" 
                size="icon" 
                title={t("common.theme")}
                className={cn(
                  "transition-all duration-300",
                  theme === "dark" 
                    ? "text-amber-500 hover:text-amber-400 hover:bg-amber-500/10" 
                    : "text-slate-600 hover:text-slate-800 hover:bg-slate-200/50"
                )}
              >
                {theme === "dark" ? (
                  <Sun className="h-5 w-5" />
                ) : (
                  <Moon className="h-5 w-5" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Choose Theme</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setTheme("light")}>
                <Sun className="h-4 w-4 mr-2 text-amber-500" />
                {theme === "light" ? "✓ " : ""}Light Mode
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme("dark")}>
                <Moon className="h-4 w-4 mr-2 text-indigo-500" />
                {theme === "dark" ? "✓ " : ""}Dark Mode
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/admin")}
            className="hidden sm:inline-flex gap-1.5 border-emerald-500/50 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
          >
            <Shield className="h-4 w-4" />
            <span className="text-xs font-semibold">Admin</span>
          </Button>

          <DropdownMenu onOpenChange={(o) => o && markAllRead()}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative">
                <Bell className="h-5 w-5" />
                {unread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground grid place-items-center">
                    {unread}
                  </span>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              <DropdownMenuLabel>Notifications</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {notifications.length === 0 && (
                <div className="px-3 py-6 text-sm text-muted-foreground text-center">You're all caught up 🌿</div>
              )}
              {notifications.slice(0, 8).map((n) => (
                <DropdownMenuItem key={n.id} className="flex flex-col items-start gap-1 py-2">
                  <span className="font-medium text-sm">{n.title}</span>
                  <span className="text-xs text-muted-foreground">{n.message}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {isAuthed ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="gap-2 hidden sm:flex">
                  <span className="h-8 w-8 rounded-full gradient-eco grid place-items-center text-primary-foreground text-sm font-semibold">
                    {user?.fullName?.charAt(0) ?? "U"}
                  </span>
                  <span className="hidden md:inline text-sm font-medium">{user?.fullName?.split(" ")[0]}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="flex flex-col">
                    <span>{user?.fullName}</span>
                    <span className="text-xs font-normal text-muted-foreground">
                      {role ?? "citizen"} • {user?.ecoPoints ?? 0} eco pts
                    </span>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate("/dashboard")}><LayoutDashboard className="mr-2 h-4 w-4" /> {t("nav.dashboard")}</DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/rewards")}><Sparkles className="mr-2 h-4 w-4" /> {t("nav.rewards")}</DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/ussd")}><Smartphone className="mr-2 h-4 w-4" /> USSD</DropdownMenuItem>
                {(role === "company" || role === "admin") && (
                  <DropdownMenuItem onClick={() => navigate("/company")}><Building2 className="mr-2 h-4 w-4" /> {t("nav.company")}</DropdownMenuItem>
                )}
                {role === "admin" && (
                  <>
                    <DropdownMenuItem onClick={() => navigate("/admin")}><Shield className="mr-2 h-4 w-4" /> {t("nav.admin")}</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate("/admin/voice-reports")}><Mic className="mr-2 h-4 w-4" /> Voice Reports</DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={async () => { await logout(); navigate("/"); }}><LogOut className="mr-2 h-4 w-4" /> {t("nav.signout")}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button onClick={() => navigate("/login")} className="gradient-eco border-0 shadow-soft hidden sm:inline-flex">
              {t("nav.signin")}
            </Button>
          )}

          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(!open)}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {open && (
        <div className="lg:hidden border-t border-border/60 bg-card animate-fade-in">
          <div className="container py-3 flex flex-col gap-1">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.to === "/"} onClick={() => setOpen(false)}
                className={({ isActive }) => cn(
                  "px-3 py-2 rounded-lg text-sm font-medium",
                  isActive ? "bg-accent text-accent-foreground" : "hover:bg-accent/60"
                )}>{l.label}</NavLink>
            ))}
            <button
              onClick={() => { setOpen(false); navigate("/admin"); }}
              className="px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
            >
              <Shield className="h-4 w-4" /> Admin Dashboard
            </button>
            {!isAuthed && <Button onClick={() => { setOpen(false); navigate("/login"); }} className="gradient-eco border-0 mt-2">{t("nav.signin")}</Button>}
          </div>
        </div>
      )}
    </header>
  );
};
