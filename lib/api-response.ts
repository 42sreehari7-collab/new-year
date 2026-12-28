import { NextResponse } from 'next/server';
import { AppError } from './errors';

export function jsonNoStore(data: unknown, init?: ResponseInit) {
  const res = NextResponse.json(data, init);
  res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.headers.set('Pragma', 'no-cache');
  return res;
}

export function handleApiError(err: unknown) {
  if (err instanceof AppError) {
    return jsonNoStore(
      { error: err.message, code: err.code },
      { status: err.statusCode }
    );
  }
  console.error('[API Error]', err instanceof Error ? err.message : 'Unknown error');
  return jsonNoStore(
    { error: 'An unexpected server error occurred. Please try again.' },
    { status: 500 }
  );
}
