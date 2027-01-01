import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sanitizeVehicleNumber, sanitizeVehicleType } from '@/lib/utils/sanitize';
import { applyApiMiddleware } from '@/lib/middleware/apiMiddleware';
import { requireSessionCompany } from '@/lib/auth-company';

export const dynamic = 'force-dynamic';

// GET: Fetch vehicles (optionally filtered by type), company-scoped
export async function GET(request: NextRequest) {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const vehicleType = searchParams.get('vehicleType');

    const where: any = { companyId: ctx.companyId };
    if (vehicleType) {
      where.vehicleType = vehicleType.toUpperCase();
    }

    const vehicles = await prisma.vehicle.findMany({
      where,
      orderBy: {
        vehicleNumber: 'asc',
      },
    });

    return NextResponse.json(
      {
        vehicles: vehicles.map(v => v.vehicleNumber),
        vehicleRecords: vehicles.map(v => ({
          id: v.id,
          vehicleNumber: v.vehicleNumber,
          vehicleType: v.vehicleType,
        })),
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Error fetching vehicles:", error);
    return NextResponse.json(
      { error: "Failed to fetch vehicles" },
      { status: 500 }
    );
  }
}

// POST: Add new vehicle (company-scoped)
export async function POST(request: NextRequest) {
  const middlewareResponse = await applyApiMiddleware(request);
  if (middlewareResponse) return middlewareResponse;

  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    let { vehicleNumber, vehicleType } = await request.json();

    if (!vehicleNumber || !vehicleType) {
      return NextResponse.json(
        { error: "Vehicle number and type are required" },
        { status: 400 }
      );
    }

    vehicleNumber = sanitizeVehicleNumber(vehicleNumber);
    vehicleType = sanitizeVehicleType(vehicleType);

    const existingVehicle = await prisma.vehicle.findUnique({
      where: {
        companyId_vehicleNumber_vehicleType: {
          companyId: ctx.companyId,
          vehicleNumber: vehicleNumber.toUpperCase(),
          vehicleType: vehicleType.toUpperCase(),
        },
      },
    });

    if (existingVehicle) {
      return NextResponse.json(
        { error: "Vehicle already exists" },
        { status: 409 }
      );
    }

    const vehicle = await prisma.vehicle.create({
      data: {
        companyId: ctx.companyId,
        vehicleNumber: vehicleNumber.toUpperCase(),
        vehicleType: vehicleType.toUpperCase(),
      },
    });

    return NextResponse.json(
      { success: true, vehicle },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Error creating vehicle:", error);
    return NextResponse.json(
      { error: "Failed to create vehicle" },
      { status: 500 }
    );
  }
}

// DELETE: Remove vehicle (company-scoped)
export async function DELETE(request: NextRequest) {
  const middlewareResponse = await applyApiMiddleware(request);
  if (middlewareResponse) return middlewareResponse;

  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const vehicleNumber = searchParams.get('vehicleNumber');
    const vehicleType = searchParams.get('vehicleType');

    if (!vehicleNumber || !vehicleType) {
      return NextResponse.json(
        { error: "Vehicle number and type are required" },
        { status: 400 }
      );
    }

    const deletedVehicle = await prisma.vehicle.delete({
      where: {
        companyId_vehicleNumber_vehicleType: {
          companyId: ctx.companyId,
          vehicleNumber: vehicleNumber.toUpperCase(),
          vehicleType: vehicleType.toUpperCase(),
        },
      },
    });

    return NextResponse.json(
      { success: true, vehicle: deletedVehicle },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Error deleting vehicle:", error);
    return NextResponse.json(
      { error: "Failed to delete vehicle" },
      { status: 500 }
    );
  }
}
