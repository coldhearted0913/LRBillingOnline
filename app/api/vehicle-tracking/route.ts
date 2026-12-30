import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAllLRs } from '@/lib/database';
import { requireSessionCompany } from '@/lib/auth-company';
import { DEFAULT_PROFIT_RATES, normalizeProfitRates } from '@/lib/types/profitRates';
import { buildVehicleTracking, PaymentEntryType, VehiclePaymentEntryDTO } from '@/lib/utils/vehicleTracking';
import { sanitizeText, sanitizeVehicleNumber } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

const VALID_ENTRY_TYPES: PaymentEntryType[] = ['MONEY_GIVEN', 'ADVANCE', 'DIESEL', 'SETTLEMENT'];

async function loadCompanyRates(companyId: string) {
  const row = await prisma.profitRateConfig.findUnique({ where: { id: companyId } });
  if (!row) return DEFAULT_PROFIT_RATES;
  try {
    return normalizeProfitRates(JSON.parse(row.ratesJson));
  } catch {
    return DEFAULT_PROFIT_RATES;
  }
}

export async function GET(request: NextRequest) {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;
    if (ctx.companyId !== 'chintamani') {
      return NextResponse.json(
        { success: false, error: 'Vehicle tracking is only enabled for Chintamani Transport' },
        { status: 403 }
      );
    }

    const sp = request.nextUrl.searchParams;
    const monthParam = sp.get('month');
    const yearParam = sp.get('year');
    const carryForward = sp.get('carryForward') === 'true';

    const month = monthParam && monthParam !== 'all' ? parseInt(monthParam, 10) : null;
    const year = yearParam && yearParam !== 'all' ? parseInt(yearParam, 10) : null;

    const [lrs, rawEntries, registeredVehicles, rates] = await Promise.all([
      getAllLRs(ctx.companyId),
      prisma.vehiclePaymentEntry.findMany({
        where: { companyId: ctx.companyId },
        orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.vehicle.findMany({
        where: { companyId: ctx.companyId },
        select: { vehicleNumber: true, vehicleType: true },
        orderBy: { vehicleNumber: 'asc' },
      }),
      loadCompanyRates(ctx.companyId),
    ]);

    const entries: VehiclePaymentEntryDTO[] = rawEntries.map((e) => ({
      id: e.id,
      vehicleNumber: e.vehicleNumber,
      vehicleType: e.vehicleType,
      driverName: e.driverName,
      entryDate: e.entryDate,
      entryType: (VALID_ENTRY_TYPES.includes(e.entryType as PaymentEntryType)
        ? e.entryType
        : 'MONEY_GIVEN') as PaymentEntryType,
      amount: e.amount,
      litres: e.litres,
      ratePerLitre: e.ratePerLitre,
      pumpName: e.pumpName,
      paymentMode: e.paymentMode,
      lrNo: e.lrNo,
      notes: e.notes,
      createdBy: e.createdBy,
    }));

    const result = buildVehicleTracking({
      lrs,
      entries,
      registeredVehicles,
      rates,
      month: month && Number.isFinite(month) && month >= 1 && month <= 12 ? month : null,
      year: year && Number.isFinite(year) ? year : null,
      carryForward,
    });

    return NextResponse.json(
      {
        success: true,
        company: {
          id: ctx.company.id,
          name: ctx.company.name,
          theme: ctx.company.theme,
        },
        ...result,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[GET /api/vehicle-tracking] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load vehicle tracking data' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;
    if (ctx.companyId !== 'chintamani') {
      return NextResponse.json(
        { success: false, error: 'Vehicle tracking is only enabled for Chintamani Transport' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const vehicleNumber = sanitizeVehicleNumber(body.vehicleNumber);
    const vehicleType = body.vehicleType ? sanitizeVehicleNumber(body.vehicleType) : null;
    const driverName = body.driverName ? sanitizeText(body.driverName) : null;
    const entryDate = typeof body.entryDate === 'string' ? body.entryDate.trim() : '';
    const entryType = String(body.entryType || '').toUpperCase() as PaymentEntryType;
    const amount = Number(body.amount);
    const litres = body.litres !== undefined && body.litres !== '' && body.litres !== null ? Number(body.litres) : null;
    const ratePerLitre =
      body.ratePerLitre !== undefined && body.ratePerLitre !== '' && body.ratePerLitre !== null
        ? Number(body.ratePerLitre)
        : null;
    const pumpName = body.pumpName ? sanitizeText(body.pumpName) : null;
    const paymentMode = body.paymentMode ? sanitizeText(body.paymentMode) : 'CASH';
    const lrNo = body.lrNo ? sanitizeText(body.lrNo) : null;
    const notes = body.notes ? sanitizeText(body.notes) : null;

    if (!vehicleNumber) {
      return NextResponse.json({ success: false, error: 'Vehicle number is required' }, { status: 400 });
    }
    if (!entryDate || !/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) {
      return NextResponse.json({ success: false, error: 'Valid entry date (YYYY-MM-DD) is required' }, { status: 400 });
    }
    if (!VALID_ENTRY_TYPES.includes(entryType)) {
      return NextResponse.json({ success: false, error: 'Invalid entry type' }, { status: 400 });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ success: false, error: 'Amount must be greater than 0' }, { status: 400 });
    }

    const created = await prisma.vehiclePaymentEntry.create({
      data: {
        companyId: ctx.companyId,
        vehicleNumber,
        vehicleType,
        driverName,
        entryDate,
        entryType,
        amount,
        litres: litres !== null && Number.isFinite(litres) && litres >= 0 ? litres : null,
        ratePerLitre: ratePerLitre !== null && Number.isFinite(ratePerLitre) && ratePerLitre >= 0 ? ratePerLitre : null,
        pumpName,
        paymentMode,
        lrNo,
        notes,
        createdBy: ctx.email,
      },
    });

    return NextResponse.json({ success: true, entry: created }, { status: 201 });
  } catch (error) {
    console.error('[POST /api/vehicle-tracking] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to save entry' },
      { status: 500 }
    );
  }
}
