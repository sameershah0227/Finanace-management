// Server-only credentials and session helpers. Never import this from a client component.
import { createHash } from 'node:crypto';
import type { NextRequest } from 'next/server';

export const SESSION_COOKIE = 'finance-session';

const USER_ID = process.env.FINANCE_USER_ID?.trim() || '';
const PASSWORD = process.env.FINANCE_PASSWORD || '';

export function hasCredentials() {
  return Boolean(USER_ID && PASSWORD);
}

export function isCredentialMatch(userId: string, pass: string) {
  return hasCredentials() && userId.trim() === USER_ID && pass === PASSWORD;
}

export function sessionValue() {
  return createHash('sha256').update(`${USER_ID}:${PASSWORD}`).digest('hex');
}

export function isValidSession(request: NextRequest) {
  return hasCredentials() && request.cookies.get(SESSION_COOKIE)?.value === sessionValue();
}
