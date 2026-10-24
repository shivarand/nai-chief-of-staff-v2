import { NextRequest, NextResponse } from 'next/server';
import { sweep } from '@/lib/finance/store';

// Deletes expired encrypted run state, stale inbox items, old redelivery guards and
// run metadata past its retention. Scheduled in vercel.json; CRON_SECRET protected.
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const result = await sweep();
    return NextResponse.json({ status: 'swept', ...result });
  } catch (error) {
    console.error('Finance sweep error:', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
