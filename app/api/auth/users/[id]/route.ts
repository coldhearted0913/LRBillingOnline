import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSessionCompany } from "@/lib/auth-company";

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    if (ctx.role !== "CEO") {
      return NextResponse.json(
        { error: "Forbidden. Only CEO can delete users." },
        { status: 403 }
      );
    }

    const userToDelete = await prisma.user.findFirst({
      where: { id: params.id, companyId: ctx.companyId },
    });

    if (!userToDelete) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    if (userToDelete.id === ctx.userId) {
      return NextResponse.json(
        { error: "Cannot delete your own account" },
        { status: 400 }
      );
    }

    // Delete user
    await prisma.user.delete({
      where: { id: params.id },
    });

    return NextResponse.json(
      { message: "User deleted successfully" },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Error deleting user:", error);
    return NextResponse.json(
      { error: "Failed to delete user" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;

    if (ctx.role !== "CEO") {
      return NextResponse.json(
        { error: "Forbidden. Only CEO can update user roles." },
        { status: 403 }
      );
    }

    const { role, phone } = await request.json();

    if (role && !["WORKER", "MANAGER", "CEO"].includes(role)) {
      return NextResponse.json(
        { error: "Invalid role" },
        { status: 400 }
      );
    }

    if (params.id === ctx.userId) {
      return NextResponse.json(
        { error: "Cannot change your own role. At least one CEO must remain admin." },
        { status: 400 }
      );
    }

    const targetUser = await prisma.user.findFirst({
      where: { id: params.id, companyId: ctx.companyId },
    });

    if (!targetUser) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    // CEO cannot change other CEO's roles
    if (targetUser.role === "CEO") {
      return NextResponse.json(
        { error: "Cannot change role of another CEO. CEO roles can only be managed by system administrator." },
        { status: 403 }
      );
    }

    // CEO cannot promote anyone to CEO role
    if (role === "CEO") {
      return NextResponse.json(
        { error: "Cannot promote users to CEO role. CEO roles can only be managed by system administrator." },
        { status: 403 }
      );
    }

    // Prepare update data
    const updateData: any = {};
    if (role) updateData.role = role;
    if (phone !== undefined) updateData.phone = phone; // Allow null/empty to clear phone

    // Update user
    const updatedUser = await prisma.user.update({
      where: { id: params.id },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        phone: true,
      },
    });

    return NextResponse.json(
      { user: updatedUser },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Error updating user role:", error);
    return NextResponse.json(
      { error: "Failed to update user role" },
      { status: 500 }
    );
  }
}
