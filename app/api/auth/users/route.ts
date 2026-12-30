import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSessionCompany } from "@/lib/auth-company";

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    if (ctx.role !== "CEO") {
      return NextResponse.json(
        { error: "Forbidden. Only CEO can view users." },
        { status: 403 }
      );
    }

    const users = await prisma.user.findMany({
      where: { companyId: ctx.companyId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        phone: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ users }, { status: 200 });
  } catch (error: any) {
    console.error("Error fetching users:", error);
    return NextResponse.json(
      { error: "Failed to fetch users" },
      { status: 500 }
    );
  }
}
