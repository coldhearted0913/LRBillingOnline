import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionCompany } from '@/lib/auth-company';

// PATCH /api/lrs/[lrNo]/status - Update LR status (company-scoped)
export async function PATCH(
  request: NextRequest,
  { params }: { params: { lrNo: string } }
) {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    const lrNo = decodeURIComponent(params.lrNo);
    const { status } = await request.json();

    if (!status) {
      return NextResponse.json(
        { success: false, error: 'Status is required' },
        { status: 400 }
      );
    }

    const validStatuses = ['LR Done', 'LR Collected', 'Bill Done', 'Bill Submitted', 'Cancelled'];
    if (!validStatuses.includes(status)) {
      return NextResponse.json(
        { success: false, error: 'Invalid status' },
        { status: 400 }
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
      status,
    });
  } catch (error: any) {
    console.error('Status update error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update status' },
      { status: 500 }
    );
  }
}
