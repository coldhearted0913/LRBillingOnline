import { NextRequest, NextResponse } from 'next/server';
import { deleteLR } from '@/lib/database';
import { requireSessionCompany } from '@/lib/auth-company';

export async function DELETE(request: NextRequest) {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    const data = await request.json();
    const { lrNo, billNo } = data;

    if (!lrNo || !billNo) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    await deleteLR(lrNo, ctx.email, ctx.companyId);

    return NextResponse.json({
      success: true,
      message: 'Additional bill entry deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting additional bill entry:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete additional bill entry' },
      { status: 500 }
    );
  }
}
