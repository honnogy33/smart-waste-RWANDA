import { useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAppStore } from "@/store/useAppStore";
import { PageLoader } from "@/components/LoadingSpinner";
import { LOCAL_ADMIN_TOKEN_KEY, restoreLocalAdmin } from "@/lib/localAdminAuth";

/** Restores the signed local account session before protected routes render. */
export const AuthBootstrap = () => {
  const setLocalSession = useAppStore((s) => s.setLocalSession);
  useEffect(() => {
    let active = true;

    const initialize = async () => {
      const token = localStorage.getItem(LOCAL_ADMIN_TOKEN_KEY);
      if (!token) {
        if (active) setLocalSession(null);
        return;
      }

      try {
        const user = await restoreLocalAdmin(token);
        if (active) setLocalSession(user);
      } catch {
        localStorage.removeItem(LOCAL_ADMIN_TOKEN_KEY);
        if (active) setLocalSession(null);
      }
    };

    void initialize();
    return () => {
      active = false;
    };
  }, [setLocalSession]);
  return null;
};

export const RequireAuth = ({ children }: { children: React.ReactNode }) => {
  const { authReady, isAuthed } = useAppStore();
  const location = useLocation();
  if (!authReady) return <PageLoader text="Checking your session..." />;
  if (!isAuthed) return <Navigate to="/login" replace state={{ from: location }} />;
  return <>{children}</>;
};

export const RequireAdmin = ({ children }: { children: React.ReactNode }) => {
  const { authReady, isAuthed, role, loadRole } = useAppStore();
  const location = useLocation();

  useEffect(() => {
    if (isAuthed && !role) void loadRole();
  }, [isAuthed, role, loadRole]);

  if (!authReady || (isAuthed && !role)) return <PageLoader text="Checking admin access..." />;
  if (!isAuthed) return <Navigate to="/login" replace state={{ from: location }} />;
  if (role !== "admin") return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};

export const RequireCitizen = ({ children }: { children: React.ReactNode }) => {
  const { authReady, isAuthed, role, loadRole } = useAppStore();
  const location = useLocation();

  useEffect(() => {
    if (isAuthed && !role) void loadRole();
  }, [isAuthed, role, loadRole]);

  if (!authReady || (isAuthed && !role)) return <PageLoader text="Checking your account..." />;
  if (!isAuthed) return <Navigate to="/login" replace state={{ from: location }} />;
  if (role !== "citizen") return <Navigate to={role === "admin" ? "/admin" : "/company"} replace />;
  return <>{children}</>;
};
