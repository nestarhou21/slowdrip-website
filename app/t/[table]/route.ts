import { NextRequest, NextResponse } from 'next/server';
import { cleanTable } from '@/lib/table';

/**
 * Where the printed table QR codes point. Keep this address working: changing
 * where it leads is free, reprinting every table card is not.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ table: string }> }) {
  const table = cleanTable((await params).table);
  return NextResponse.redirect(new URL(table ? `/menu?table=${table}` : '/menu', req.url), 307);
}
