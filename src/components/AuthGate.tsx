import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAppStore } from "@/store/useAppStore";

/** Bootstraps the Supabase auth listener exactly once. */
export const AuthBootstrap = () => {
  const setSession = useAppStore((s) => s.setSession);
  useEffect(() => {
    // Set up listener FIRST
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    // Then check existing session
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));
    return () => sub.subscription.unsubscribe();
  }, [setSession]);
  return null;
};

export const RequireAuth = ({ children }: { children: React.ReactNode }) => {
  // Allow all users including guests - no redirect to login
  return <>{children}</>;
};
