#!/usr/bin/env node
/**
 * Idempotently ensure the Chintamani company and CEO user exist in PostgreSQL.
 *
 * Usage:
 *   CHINTAMANI_ADMIN_PASSWORD='<password>' node prisma/seed-chintamani-user.js
 *
 * Optional env:
 *   CHINTAMANI_ADMIN_EMAIL (defaults to chintamani24trans@gmail.com)
 *   CHINTAMANI_ADMIN_NAME  (defaults to Chintamani Transport)
 */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.CHINTAMANI_ADMIN_EMAIL || 'chintamani24trans@gmail.com')
    .trim()
    .toLowerCase();
  const password = process.env.CHINTAMANI_ADMIN_PASSWORD;
  const name = (process.env.CHINTAMANI_ADMIN_NAME || 'Chintamani Transport').trim();

  if (!password) {
    console.error('Error: CHINTAMANI_ADMIN_PASSWORD environment variable is required.');
    process.exit(1);
  }

  await prisma.company.upsert({
    where: { id: 'chintamani' },
    update: {
      code: 'CHINTAMANI',
      name: 'Chintamani Transport',
      lrPrefix: 'CT/',
      themeColor: 'orange',
    },
    create: {
      id: 'chintamani',
      code: 'CHINTAMANI',
      name: 'Chintamani Transport',
      lrPrefix: 'CT/',
      themeColor: 'orange',
    },
  });

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      password: hashedPassword,
      name,
      role: 'CEO',
      companyId: 'chintamani',
      isActive: true,
    },
    create: {
      email,
      password: hashedPassword,
      name,
      role: 'CEO',
      companyId: 'chintamani',
      isActive: true,
    },
    select: {
      id: true,
      email: true,
      role: true,
      companyId: true,
      isActive: true,
    },
  });

  console.log('Chintamani company and CEO user ready:', user);
}

main()
  .catch((err) => {
    console.error('Failed to provision Chintamani user:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
