import { NextRequest, NextResponse } from 'next/server';
import { AppwriteException, Client, Storage } from 'node-appwrite';
import { InputFile } from 'node-appwrite/file';
import { isValidSession } from '@/src/lib/server-auth';
import { normalizeState } from '@/src/lib/storage';
import type { FinanceState } from '@/src/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function getConfig() {
  const projectId = process.env.APPWRITE_PROJECT_ID;
  const apiKey = process.env.APPWRITE_API_KEY;
  if (!projectId || !apiKey) return null;
  return {
    endpoint: process.env.APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1',
    projectId,
    apiKey,
    bucketId: process.env.APPWRITE_BUCKET_ID || 'finance-manager',
    fileId: process.env.APPWRITE_FILE_ID || 'finance-state',
  };
}

function getStorage(config: NonNullable<ReturnType<typeof getConfig>>) {
  const client = new Client()
    .setEndpoint(config.endpoint)
    .setProject(config.projectId)
    .setKey(config.apiKey);
  return new Storage(client);
}

function isAuthed(request: NextRequest) {
  return isValidSession(request);
}

function errorCode(error: unknown) {
  if (error instanceof AppwriteException) return error.code;
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === 'number' ? code : undefined;
  }
  return undefined;
}

async function ensureBucket(storage: Storage, bucketId: string) {
  try {
    await storage.getBucket({ bucketId });
  } catch (error) {
    if (errorCode(error) !== 404) throw error;
    await storage.createBucket({
      bucketId,
      name: 'Finance Manager',
      permissions: [],
      fileSecurity: false,
      enabled: true,
      maximumFileSize: 20 * 1024 * 1024,
      encryption: true,
      description: 'Private finance state for My Finance',
    });
  }
}

function isValidState(value: unknown): value is FinanceState {
  if (!value || typeof value !== 'object') return false;
  const state = value as Partial<FinanceState>;
  return Boolean(
    state.accounts &&
    typeof state.accounts.cash === 'number' &&
    typeof state.accounts.bank === 'number' &&
    state.personalMoney &&
    typeof state.personalMoney.amount === 'number' &&
    Array.isArray(state.personalMoney.records) &&
    Array.isArray(state.transactions) &&
    Array.isArray(state.siblingPayments) &&
    Array.isArray(state.dailyNotes) &&
    Array.isArray(state.auditEntries),
  );
}

function unauthorized() {
  // Expected during a signed-out or expired session. Return 200 so the browser
  // does not log a failed network request; the client reads the ok flag.
  return NextResponse.json({ ok: false, reason: 'unauthorized' });
}

function notConfigured() {
  // Local-only mode is a supported fallback, not an error.
  return NextResponse.json({ ok: false, reason: 'not-configured' });
}

export async function GET(request: NextRequest) {
  if (!isAuthed(request)) return unauthorized();
  const config = getConfig();
  if (!config) return notConfigured();

  try {
    const storage = getStorage(config);
    await ensureBucket(storage, config.bucketId);
    const bytes = await storage.getFileDownload({
      bucketId: config.bucketId,
      fileId: config.fileId,
    });
    const text = Buffer.from(bytes).toString('utf8');
    const parsed = JSON.parse(text);
    return NextResponse.json({ ok: true, state: normalizeState(parsed?.state ?? parsed) });
  } catch (error) {
    const code = errorCode(error);
    if (code === 404) return NextResponse.json({ ok: false, reason: 'empty' });
    return NextResponse.json({ ok: false, reason: 'read-failed' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  if (!isAuthed(request)) return unauthorized();
  const config = getConfig();
  if (!config) return notConfigured();

  const body = await request.json().catch(() => null);
  if (!isValidState(body?.state)) {
    return NextResponse.json({ ok: false, reason: 'invalid-state' }, { status: 400 });
  }

  const json = JSON.stringify({
    state: normalizeState(body.state),
    updatedAt: new Date().toISOString(),
  });
  const makeFile = () => InputFile.fromPlainText(json, 'finance-state.json');

  try {
    const storage = getStorage(config);
    await ensureBucket(storage, config.bucketId);

    try {
      await storage.createFile({
        bucketId: config.bucketId,
        fileId: config.fileId,
        file: makeFile(),
        permissions: [],
      });
    } catch (error) {
      if (errorCode(error) !== 409) throw error;
      await storage.deleteFile({ bucketId: config.bucketId, fileId: config.fileId });
      await storage.createFile({
        bucketId: config.bucketId,
        fileId: config.fileId,
        file: makeFile(),
        permissions: [],
      });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, reason: 'write-failed' }, { status: 500 });
  }
}
