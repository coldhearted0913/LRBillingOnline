import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSessionCompany } from "@/lib/auth-company";

export const dynamic = 'force-dynamic';

// GET: Fetch all descriptions (company-scoped)
export async function GET() {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    const descriptions = await prisma.goodsDescription.findMany({
      where: { companyId: ctx.companyId },
      orderBy: { description: 'asc' },
    });

    return NextResponse.json(
      { descriptions: descriptions.map(d => d.description) },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Error fetching descriptions:", error);
    return NextResponse.json(
      { error: "Failed to fetch descriptions" },
      { status: 500 }
    );
  }
}

// POST: Add new description (company-scoped)
export async function POST(request: NextRequest) {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    const { description } = await request.json();

    if (!description || !description.trim()) {
      return NextResponse.json(
        { error: "Description is required" },
        { status: 400 }
      );
    }

    const clean = description.trim();
    const existingDescription = await prisma.goodsDescription.findUnique({
      where: {
        companyId_description: {
          companyId: ctx.companyId,
          description: clean,
        },
      },
    });

    if (existingDescription) {
      return NextResponse.json(
        { error: "Description already exists" },
        { status: 409 }
      );
    }

    const newDescription = await prisma.goodsDescription.create({
      data: {
        companyId: ctx.companyId,
        description: clean,
      },
    });

    return NextResponse.json(
      { success: true, description: newDescription },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Error creating description:", error);
    return NextResponse.json(
      { error: "Failed to create description" },
      { status: 500 }
    );
  }
}

// DELETE: Remove description (company-scoped)
export async function DELETE(request: NextRequest) {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const description = searchParams.get('description');

    if (!description) {
      return NextResponse.json(
        { error: "Description is required" },
        { status: 400 }
      );
    }

    const deletedDescription = await prisma.goodsDescription.delete({
      where: {
        companyId_description: {
          companyId: ctx.companyId,
          description,
        },
      },
    });

    return NextResponse.json(
      { success: true, description: deletedDescription },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Error deleting description:", error);
    return NextResponse.json(
      { error: "Failed to delete description" },
      { status: 500 }
    );
  }
}
