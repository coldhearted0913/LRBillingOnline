import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sanitizeText, sanitizePhone } from '@/lib/utils/sanitize';
import { applyApiMiddleware } from '@/lib/middleware/apiMiddleware';
import { requireSessionCompany } from '@/lib/auth-company';

export const dynamic = 'force-dynamic';

// GET: Fetch all drivers (company-scoped)
export async function GET() {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    const drivers = await prisma.driver.findMany({
      where: { companyId: ctx.companyId },
      orderBy: { name: 'asc' },
    });

    return NextResponse.json(
      { drivers: drivers.map(d => ({ id: d.id, name: d.name, phoneNumber: d.phoneNumber })) },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Error fetching drivers:", error);
    return NextResponse.json(
      { error: "Failed to fetch drivers" },
      { status: 500 }
    );
  }
}

// POST: Add new driver (company-scoped)
export async function POST(request: NextRequest) {
  const middlewareResponse = await applyApiMiddleware(request);
  if (middlewareResponse) return middlewareResponse;

  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    let { name, phoneNumber } = await request.json();

    if (!name || !phoneNumber) {
      return NextResponse.json(
        { error: "Driver name and phone number are required" },
        { status: 400 }
      );
    }

    name = sanitizeText(name);
    phoneNumber = sanitizePhone(phoneNumber);

    const existingDriver = await prisma.driver.findFirst({
      where: {
        companyId: ctx.companyId,
        name: name.trim(),
        phoneNumber: phoneNumber.trim(),
      },
    });

    if (existingDriver) {
      return NextResponse.json(
        { error: "Driver with this name and number already exists" },
        { status: 409 }
      );
    }

    const driver = await prisma.driver.create({
      data: {
        companyId: ctx.companyId,
        name: name.trim(),
        phoneNumber: phoneNumber.trim(),
      },
    });

    return NextResponse.json(
      { success: true, driver: { id: driver.id, name: driver.name, phoneNumber: driver.phoneNumber } },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Error creating driver:", error);
    return NextResponse.json(
      { error: "Failed to create driver" },
      { status: 500 }
    );
  }
}

// DELETE: Delete driver (company-scoped)
export async function DELETE(request: NextRequest) {
  const middlewareResponse = await applyApiMiddleware(request);
  if (middlewareResponse) return middlewareResponse;

  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const driverId = searchParams.get('driverId');

    if (!driverId) {
      return NextResponse.json(
        { error: "Driver ID is required" },
        { status: 400 }
      );
    }

    const existing = await prisma.driver.findFirst({
      where: { id: driverId, companyId: ctx.companyId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Driver not found" }, { status: 404 });
    }

    await prisma.driver.delete({
      where: { id: driverId },
    });

    return NextResponse.json(
      { success: true, message: "Driver deleted successfully" },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Error deleting driver:", error);
    return NextResponse.json(
      { error: "Failed to delete driver" },
      { status: 500 }
    );
  }
}
