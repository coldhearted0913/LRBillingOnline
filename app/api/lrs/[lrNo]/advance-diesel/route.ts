import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionCompany } from '@/lib/auth-company';

const toNonNegativeFloat = (val: unknown): number | null => {
  if (val === undefined) return null;
  if (val === null || val === '') return 0;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return NaN;
  return num;
};

// PATCH /api/lrs/[lrNo]/advance-diesel - Inline update advance and/or diesel (company-scoped)
export async function PATCH(
  request: NextRequest,
  { params }: { params: { lrNo: string } }
) {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    const lrNo = decodeURIComponent(params.lrNo);
    const body = await request.json().catch(() => ({}));

    const data: { advance?: number; diesel?: number } = {};

    const parsedAdvance = toNonNegativeFloat(body.advance);
    if (Number.isNaN(parsedAdvance)) {
      return NextResponse.json(
        { success: false, error: 'Advance must be a non-negative number' },
        { status: 400 }
      );
    }
    if (parsedAdvance !== null) data.advance = parsedAdvance;

    const parsedDiesel = toNonNegativeFloat(body.diesel);
    if (Number.isNaN(parsedDiesel)) {
      return NextResponse.json(
        { success: false, error: 'Diesel must be a non-negative number' },
        { status: 400 }
      );
    }
    if (parsedDiesel !== null) data.diesel = parsedDiesel;

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { success: false, error: 'Provide advance or diesel to update' },
        { status: 400 }
      );
    }

    const updated = await prisma.lR.update({
      where: {
        companyId_lrNo: { companyId: ctx.companyId, lrNo },
      },
      data,
      select: {
        lrNo: true,
        advance: true,
        diesel: true,
      },
    });

    return NextResponse.json({
      success: true,
      lrNo: updated.lrNo,
      advance: updated.advance ?? 0,
      diesel: updated.diesel ?? 0,
    });
  } catch (error: any) {
    console.error('Advance/diesel update error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update advance/diesel' },
      { status: 500 }
    );
  }
}
