import { NextRequest, NextResponse } from 'next/server';
import { isValidSession } from '@/src/lib/server-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const ok = isValidSession(request);
  return NextResponse.json({ ok });
}
