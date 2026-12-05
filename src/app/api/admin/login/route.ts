import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signSession, SESSION_COOKIE } from "@/lib/auth";

/**
 * Admin sign-in.
 *
 * Guards against password guessing: after 5 wrong tries from the same address
 * (or for the same email) within 15 minutes, sign-in is refused until the window
 * passes, and every wrong try waits a moment before answering. The counts live
 * in this server's memory, so they slow an attacker down rather than stop one
 * completely; a long, unique password is still the real protection.
 *
 * A wrong email and a wrong password take the same time and get the same
 * answer, so the response never reveals which emails have accounts.
 */
const WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 5;
const failures = new Map<string, { count: number; first: number }>();

/** A bcrypt hash of a random value, compared when the email has no account so both cases take as long. */
const DUMMY_HASH = "$2a$10$CwTycUXWue0Thq9StjUM0uJ8.dH0gU5/sTqZrYJQnF6u5H6Pp0b2K";

function blocked(key: string, now: number) {
  const entry = failures.get(key);
  if (!entry) return false;
  if (now - entry.first > WINDOW_MS) {
    failures.delete(key);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

function recordFailure(key: string, now: number) {
  const entry = failures.get(key);
  if (!entry || now - entry.first > WINDOW_MS) failures.set(key, { count: 1, first: now });
  else entry.count++;
  // Keep the map small on a long-running server.
  if (failures.size > 5000) failures.clear();
}

export async function POST(request: NextRequest) {
  const { email, password } = await request.json().catch(() => ({}));

  if (typeof email !== "string" || typeof password !== "string" || email.length > 200 || password.length > 200) {
    return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
  }

  const now = Date.now();
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const normalised = email.trim().toLowerCase();
  const keys = [`ip:${ip}`, `email:${normalised}`];
  if (keys.some((k) => blocked(k, now))) {
    return NextResponse.json({ error: "Too many sign-in attempts. Wait 15 minutes and try again." }, { status: 429 });
  }

  const user = await prisma.user.findFirst({ where: { email: { equals: email.trim(), mode: "insensitive" } } });
  const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !valid) {
    keys.forEach((k) => recordFailure(k, now));
    // Slow down guessing: each wrong try waits about a second.
    await new Promise((r) => setTimeout(r, 800 + Math.random() * 400));
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  keys.forEach((k) => failures.delete(k));
  const token = await signSession({ sub: user.id, email: user.email });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Not sent on requests another site starts in the background; the proxy also checks
    // that every admin change comes from this site (see proxy.ts).
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}
