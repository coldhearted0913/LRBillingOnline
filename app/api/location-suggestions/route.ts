import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionCompany } from '@/lib/auth-company';
import { sanitizeLocation, sanitizeVehicleNumber } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

export type SuggestionFieldType = 'FROM' | 'TO' | 'CONSIGNOR' | 'CONSIGNEE' | 'VEHICLE_TYPE' | 'VEHICLE_NUMBER';
const VALID_TYPES: SuggestionFieldType[] = ['FROM', 'TO', 'CONSIGNOR', 'CONSIGNEE', 'VEHICLE_TYPE', 'VEHICLE_NUMBER'];

const addUnique = (set: Set<string>, raw?: string | null, splitSlash = false) => {
  if (!raw) return;
  const parts = splitSlash ? raw.split('/') : [raw];
  for (const part of parts) {
    const clean = part.trim();
    if (clean) set.add(clean);
  }
};

// GET: Return all saved suggestions (plus distinct historical LR values) scoped to logged-in company
export async function GET() {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    const [saved, lrs, vehicles] = await Promise.all([
      prisma.locationSuggestion.findMany({
        where: { companyId: ctx.companyId },
        select: { fieldType: true, value: true },
        orderBy: { value: 'asc' },
      }),
      prisma.lR.findMany({
        where: { companyId: ctx.companyId },
        select: {
          fromLocation: true,
          toLocation: true,
          consignor: true,
          consignee: true,
          vehicleType: true,
          vehicleNumber: true,
        },
      }),
      prisma.vehicle.findMany({
        where: { companyId: ctx.companyId },
        select: { vehicleType: true, vehicleNumber: true },
      }),
    ]);

    const buckets: Record<SuggestionFieldType, Set<string>> = {
      FROM: new Set(),
      TO: new Set(),
      CONSIGNOR: new Set(),
      CONSIGNEE: new Set(),
      VEHICLE_TYPE: new Set(['PICKUP', 'TRUCK', 'TOROUS']),
      VEHICLE_NUMBER: new Set(),
    };

    for (const s of saved) {
      const ft = s.fieldType.toUpperCase() as SuggestionFieldType;
      if (buckets[ft]) addUnique(buckets[ft], s.value, false);
    }

    for (const lr of lrs) {
      addUnique(buckets.FROM, lr.fromLocation, false);
      addUnique(buckets.TO, lr.toLocation, false);
      addUnique(buckets.CONSIGNOR, lr.consignor, true);
      addUnique(buckets.CONSIGNEE, lr.consignee, true);
      if (lr.vehicleType?.trim()) buckets.VEHICLE_TYPE.add(lr.vehicleType.trim().toUpperCase());
      if (lr.vehicleNumber?.trim()) buckets.VEHICLE_NUMBER.add(lr.vehicleNumber.trim().toUpperCase());
    }

    for (const v of vehicles) {
      if (v.vehicleType?.trim()) buckets.VEHICLE_TYPE.add(v.vehicleType.trim().toUpperCase());
      if (v.vehicleNumber?.trim()) buckets.VEHICLE_NUMBER.add(v.vehicleNumber.trim().toUpperCase());
    }

    const sortCI = (set: Set<string>) =>
      Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));

    return NextResponse.json(
      {
        success: true,
        suggestions: {
          FROM: sortCI(buckets.FROM),
          TO: sortCI(buckets.TO),
          CONSIGNOR: sortCI(buckets.CONSIGNOR),
          CONSIGNEE: sortCI(buckets.CONSIGNEE),
          VEHICLE_TYPE: sortCI(buckets.VEHICLE_TYPE),
          VEHICLE_NUMBER: sortCI(buckets.VEHICLE_NUMBER),
        },
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[GET /api/location-suggestions] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load suggestions' },
      { status: 500 }
    );
  }
}

// POST: Add a suggestion manually
export async function POST(request: NextRequest) {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    const body = await request.json().catch(() => ({}));
    const fieldType = String(body.fieldType || '').toUpperCase() as SuggestionFieldType;
    const rawValue =
      fieldType === 'VEHICLE_NUMBER'
        ? sanitizeVehicleNumber(body.value)
        : sanitizeLocation(body.value);
    const value =
      fieldType === 'VEHICLE_TYPE' || fieldType === 'VEHICLE_NUMBER'
        ? rawValue.toUpperCase()
        : rawValue;

    if (!VALID_TYPES.includes(fieldType) || !value) {
      return NextResponse.json(
        { success: false, error: 'Valid fieldType and value are required' },
        { status: 400 }
      );
    }

    await prisma.locationSuggestion.upsert({
      where: {
        companyId_fieldType_value: {
          companyId: ctx.companyId,
          fieldType,
          value,
        },
      },
      update: {},
      create: {
        companyId: ctx.companyId,
        fieldType,
        value,
      },
    });

    return NextResponse.json({ success: true, fieldType, value });
  } catch (error) {
    console.error('[POST /api/location-suggestions] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to save suggestion' },
      { status: 500 }
    );
  }
}

// DELETE: Remove a saved suggestion
export async function DELETE(request: NextRequest) {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    const sp = request.nextUrl.searchParams;
    const fieldType = String(sp.get('fieldType') || '').toUpperCase() as SuggestionFieldType;
    const value = (sp.get('value') || '').trim();

    if (!VALID_TYPES.includes(fieldType) || !value) {
      return NextResponse.json(
        { success: false, error: 'Valid fieldType and value are required' },
        { status: 400 }
      );
    }

    await prisma.locationSuggestion.deleteMany({
      where: {
        companyId: ctx.companyId,
        fieldType,
        value,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[DELETE /api/location-suggestions] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete suggestion' },
      { status: 500 }
    );
  }
}
