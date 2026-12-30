import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionCompany } from '@/lib/auth-company';

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    const existing = await prisma.vehiclePaymentEntry.findFirst({
      where: {
        id: params.id,
        companyId: ctx.companyId,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Entry not found' },
        { status: 404 }
      );
    }

    await prisma.vehiclePaymentEntry.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ success: true, message: 'Entry deleted' });
  } catch (error) {
    console.error('[DELETE /api/vehicle-tracking/[id]] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete entry' },
      { status: 500 }
    );
  }
}
