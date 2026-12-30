import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionCompany } from '@/lib/auth-company';

/**
 * PUT /api/lrs/status
 * Update LR status (company-scoped)
 */
export async function PUT(request: NextRequest) {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    if (ctx.role !== 'CEO' && ctx.role !== 'MANAGER') {
      return NextResponse.json(
        { error: 'Forbidden. Only CEO and MANAGER can update status.' },
        { status: 403 }
      );
    }

    const { lrNo, status } = await request.json();

    if (!lrNo || !status) {
      return NextResponse.json(
        { error: 'LR No and status are required' },
        { status: 400 }
      );
    }

    const lr = await prisma.lR.findUnique({
      where: {
        companyId_lrNo: { companyId: ctx.companyId, lrNo },
      },
    });

    if (!lr) {
      return NextResponse.json(
        { error: 'LR not found' },
        { status: 404 }
      );
    }

    await prisma.lR.update({
      where: {
        companyId_lrNo: { companyId: ctx.companyId, lrNo },
      },
      data: { status },
    });

    return NextResponse.json({
      success: true,
      message: 'Status updated successfully',
    });
  } catch (error: any) {
    console.error('[Update Status] Error:', error);
    return NextResponse.json(
      { error: 'Failed to update status' },
      { status: 500 }
    );
  }
}
