import { NextRequest, NextResponse } from 'next/server';
import { getLRByNumber, updateLR, deleteLR } from '@/lib/database';
import { sanitizeLRData } from '@/lib/utils/sanitize';
import { applyApiMiddleware } from '@/lib/middleware/apiMiddleware';
import { requireSessionCompany } from '@/lib/auth-company';
import { saveLocationSuggestionsFromLR } from '@/lib/locationSuggestions';

// GET /api/lrs/[lrNo] - Get specific LR (company-scoped)
export async function GET(
  request: NextRequest,
  { params }: { params: { lrNo: string } }
) {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    const lrNo = decodeURIComponent(params.lrNo);
    const lr = await getLRByNumber(lrNo, ctx.companyId);

    if (lr) {
      return NextResponse.json({ success: true, lr });
    } else {
      return NextResponse.json(
        { success: false, error: 'LR not found' },
        { status: 404 }
      );
    }
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch LR' },
      { status: 500 }
    );
  }
}

// PUT /api/lrs/[lrNo] - Update LR (company-scoped)
export async function PUT(
  request: NextRequest,
  { params }: { params: { lrNo: string } }
) {
  const middlewareResponse = await applyApiMiddleware(request);
  if (middlewareResponse) return middlewareResponse;

  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    const lrNo = decodeURIComponent(params.lrNo);
    let lrData = await request.json();

    lrData = sanitizeLRData(lrData);

    const success = await updateLR(lrNo, lrData, ctx.companyId);

    if (success) {
      if (ctx.companyId === 'chintamani') {
        await saveLocationSuggestionsFromLR(ctx.companyId, lrData);
      }
      return NextResponse.json({ success: true, message: 'LR updated successfully' });
    } else {
      return NextResponse.json(
        { success: false, error: 'Failed to update LR' },
        { status: 500 }
      );
    }
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to update LR' },
      { status: 500 }
    );
  }
}

// DELETE /api/lrs/[lrNo] - Delete LR (company-scoped)
export async function DELETE(
  request: NextRequest,
  { params }: { params: { lrNo: string } }
) {
  const middlewareResponse = await applyApiMiddleware(request);
  if (middlewareResponse) return middlewareResponse;

  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    if (ctx.role !== 'CEO' && ctx.role !== 'MANAGER') {
      return NextResponse.json(
        { success: false, error: 'Forbidden. Only CEO and MANAGER can delete LRs.' },
        { status: 403 }
      );
    }

    const lrNo = decodeURIComponent(params.lrNo);
    const success = await deleteLR(lrNo, ctx.email || ctx.userId, ctx.companyId);

    if (success) {
      return NextResponse.json({ success: true, message: 'LR deleted successfully' });
    } else {
      return NextResponse.json(
        { success: false, error: 'Failed to delete LR' },
        { status: 500 }
      );
    }
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to delete LR' },
      { status: 500 }
    );
  }
}
