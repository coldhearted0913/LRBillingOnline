import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from './auth';
import { DEFAULT_COMPANY_ID, getCompanyConfig, CompanyConfig } from './company';
import { prisma } from './prisma';

export interface SessionCompanyContext {
  userId: string;
  email: string;
  name?: string | null;
  role: string;
  companyId: string;
  company: CompanyConfig;
}

export async function getSessionCompany(): Promise<SessionCompanyContext | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return null;

  const user = session.user as {
    id?: string;
    email: string;
    name?: string | null;
    role?: string;
    companyId?: string;
    companyCode?: string;
  };

  let companyId = user.companyId;
  let userId = user.id || '';
  let role = user.role || 'WORKER';

  // Fallback lookup if an older JWT didn't include companyId
  if (!companyId || !userId) {
    const dbUser = await prisma.user.findUnique({
      where: { email: user.email.toLowerCase() },
      select: { id: true, role: true, companyId: true, isActive: true },
    });
    if (!dbUser || !dbUser.isActive) return null;
    companyId = dbUser.companyId || DEFAULT_COMPANY_ID;
    userId = dbUser.id;
    role = dbUser.role;
  }

  return {
    userId,
    email: user.email,
    name: user.name,
    role,
    companyId,
    company: getCompanyConfig(companyId || user.companyCode),
  };
}

export async function requireSessionCompany(): Promise<
  | { ctx: SessionCompanyContext; error?: never }
  | { ctx?: never; error: NextResponse }
> {
  const ctx = await getSessionCompany();
  if (!ctx) {
    return {
      error: NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      ),
    };
  }
  return { ctx };
}
