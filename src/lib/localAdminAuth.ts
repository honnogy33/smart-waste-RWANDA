export const LOCAL_ADMIN_TOKEN_KEY = "smart-waste.local-admin-token";

export interface LocalAdminUser {
  username: string;
  role: "admin" | "citizen" | "company";
  fullName: string;
  id: string;
  nationalId: string;
  phone: string;
  email: string;
  province: string;
  district: string;
  sector: string;
  cell: string;
  village: string;
  houseNumber: string;
  ecoPoints: number;
}

interface AdminAuthResponse {
  token?: string;
  user?: LocalAdminUser;
  error?: string;
  challengeId?: string;
  question?: string;
  options?: string[];
}

const readResponse = async (response: Response): Promise<AdminAuthResponse> => {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "The local sign-in service is unavailable. Configure backend/.env and start the API on port 5001.");
  }
  return data;
};

export const signInLocalAdmin = async (username: string, password: string) => {
  const response = await fetch("/api/auth/admin-login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const result = await readResponse(response);
  if (!result.token || !result.user) throw new Error("The admin service returned an invalid session.");
  localStorage.setItem(LOCAL_ADMIN_TOKEN_KEY, result.token);
  return result.user;
};

export const restoreLocalAdmin = async (token: string) => {
  const response = await fetch("/api/auth/session", {
    headers: { authorization: `Bearer ${token}` },
  });
  const result = await readResponse(response);
  if (!result.user) throw new Error("The admin session is invalid.");
  return result.user;
};

export const signInLocalCitizen = async (identifier: string, password: string) => {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier, password }),
  });
  const result = await readResponse(response);
  if (!result.token || !result.user) throw new Error("The sign-in service returned an invalid session.");
  localStorage.setItem(LOCAL_ADMIN_TOKEN_KEY, result.token);
  return result.user;
};

export const getLocalRegistrationChallenge = async () => {
  const response = await fetch("/api/auth/register-challenge");
  const result = await readResponse(response);
  if (!result.challengeId || !result.question) throw new Error("The verification service returned an invalid challenge.");
  return { challengeId: result.challengeId, question: result.question };
};

export const getLocalLocationOptions = async (params: {
  level: "cells" | "villages";
  province: string;
  district: string;
  sector: string;
  cell?: string;
}) => {
  const query = new URLSearchParams(params);
  const response = await fetch(`/api/auth/location-options?${query.toString()}`);
  const result = await readResponse(response);
  return result.options ?? [];
};

export const registerLocalCitizen = async (details: Record<string, string>) => {
  const response = await fetch("/api/auth/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(details),
  });
  const result = await readResponse(response);
  if (!result.token || !result.user) throw new Error("The registration service returned an invalid session.");
  localStorage.setItem(LOCAL_ADMIN_TOKEN_KEY, result.token);
  return result.user;
};