import { NextRequest, NextResponse } from 'next/server';
import { getLRByNumber } from '@/lib/database';
import { requireSessionCompany } from '@/lib/auth-company';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    const searchParams = request.nextUrl.searchParams;
    const lrNo = searchParams.get('lrNo');
    const excludeLrNo = searchParams.get('excludeLrNo');

    if (!lrNo) {
      return NextResponse.json(
        { success: false, error: 'LR number is required' },
        { status: 400 }
      );
    }

    const existingLR = await getLRByNumber(lrNo, ctx.companyId);

    if (excludeLrNo && existingLR && existingLR['LR No'] === excludeLrNo) {
      return NextResponse.json({ success: true, exists: false });
    }

    return NextResponse.json({
      success: true,
      exists: !!existingLR,
      lr: existingLR || null,
    });
  } catch (error) {
    console.error('Check duplicate error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to check duplicate' },
      { status: 500 }
    );
  }
}
