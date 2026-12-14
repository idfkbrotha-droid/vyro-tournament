import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { ADMIN_COOKIE } from "./types";

const SESSION_SECONDS = 60 * 60 * 12;

function adminPassword(): string | null {
  const value = process.env.ADMIN_PASSWORD;
  return value && value.length >= 8 ? value : null;
}

function secret(): string | null {
  const password = adminPassword();
  if (!password) return null;
  return (
    process.env.ADMIN_SESSION_SECRET ??
    createHash("sha256").update(`vyro-session:${password}`).digest("hex")
  );
}

function sign(payload: string, key: string) {
  return createHmac("sha256", key).update(payload).digest("hex");
}

function safeEqual(a: string, b: string) {
  const left = createHash("sha256").update(a).digest();
  const right = createHash("sha256").update(b).digest();
  return timingSafeEqual(left, right);
}

/** Why the admin password can or can't be used. */
export function passwordState(): "ok" | "missing" | "short" {
  const value = process.env.ADMIN_PASSWORD;
  if (!value) return "missing";
  return value.length >= 8 ? "ok" : "short";
}

export function isConfigured() {
  return adminPassword() !== null;
}

export function checkPassword(candidate: string) {
  const password = adminPassword();
  return password !== null && safeEqual(candidate, password);
}

export async function startSession() {
  const key = secret();
  if (!key) return;
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const payload = `admin.${expires}`;
  const store = await cookies();
  store.set(ADMIN_COOKIE, `${payload}.${sign(payload, key)}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

export async function endSession() {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const key = secret();
  if (!key) return false;
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE)?.value;
  if (!token) return false;
  const [role, expires, signature] = token.split(".");
  if (role !== "admin" || !expires || !signature) return false;
  if (!safeEqual(signature, sign(`${role}.${expires}`, key))) return false;
  return Number(expires) > Date.now() / 1000;
}

/* Tiny in-memory limiter so the login form can't be brute-forced. */
const attempts = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 8;

export function rateLimited(key: string): boolean {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_ATTEMPTS;
}

export function clearAttempts(key: string) {
  attempts.delete(key);
}
