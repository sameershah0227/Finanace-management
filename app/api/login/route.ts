import { NextRequest, NextResponse } from 'next/server';
import { hasCredentials, isCredentialMatch, SESSION_COOKIE, sessionValue } from '@/src/lib/server-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const userId = typeof body?.userId === 'string' ? body.userId.trim() : '';
  const pass = typeof body?.pass === 'string' ? body.pass : '';

  if (!hasCredentials()) {
    return NextResponse.json({ ok: false, reason: 'not-configured' });
  }
  if (!isCredentialMatch(userId, pass)) {
    return NextResponse.json({ ok: false });
  }

  const response = NextResponse.json({ ok: true, userId });
  response.cookies.set(SESSION_COOKIE, sessionValue(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
