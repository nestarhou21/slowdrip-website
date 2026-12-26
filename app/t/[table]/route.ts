import { NextRequest, NextResponse } from 'next/server';
import { cleanTable, cleanZone } from '@/lib/table';

/**
 * Where the printed table QR codes point. Keep this address working: changing
 * where it leads is free, reprinting every table card is not.
 * /t/2-5 is zone 2, table 5. /t/5 is a card from before there were zones.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ table: string }> }) {
  const code = (await params).table;
  const zone = /^\d-/.test(code) ? cleanZone(code[0]) : null;
  const table = cleanTable(zone ? code.slice(2) : code);
  return NextResponse.redirect(new URL(table ? `/menu?${zone ? `zone=${zone}&` : ''}table=${table}` : '/menu', req.url), 307);
}
