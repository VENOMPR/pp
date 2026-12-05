import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { generateOpaqueToken, hashPassword, hashToken } from './security';

const defaultDbPath = path.resolve(process.cwd(), 'prisma/dev.db');
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = `file:${defaultDbPath}`;
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export async function ensureInitialSeed(): Promise<void> {
  await prisma.settings.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      sessionExpirationMinutes: 30,
      verificationExpirationSeconds: 300,
      maxVerificationAttempts: 3,
      autoCleanupEnabled: true,
      rateLimitPerMinute: 60,
    },
  });

  const envPassword = process.env.ADMIN_INITIAL_PASSWORD?.trim();
  const envEmail = (process.env.ADMIN_INITIAL_EMAIL?.trim() || 'admin@kraven.local').toLowerCase();
  if (envPassword && envPassword.length >= 8) {
    const existingAdmin = await prisma.admin.findUnique({ where: { email: envEmail } });
    if (!existingAdmin) {
      await prisma.admin.create({
        data: {
          email: envEmail,
          name: 'Primary administrator',
          passwordHash: hashPassword(envPassword),
          role: 'SUPER_ADMIN',
          isActive: true,
        },
      });
    }
  }

  const sessionCount = await prisma.session.count();
  const initialized = await prisma.auditLog.findFirst({
    where: { action: { in: ['SEED_INITIALIZED', 'TEST_DATA_CLEARED'] } },
    select: { id: true },
  });
  if (sessionCount === 0 && !initialized) {
    const now = new Date();
    const futureExpiry = new Date(now.getTime() + 45 * 60 * 1000);
    const pastTime = (minsAgo: number) => new Date(now.getTime() - minsAgo * 60 * 1000);

    const demoSessions = [
      {
        maskedIdentifier: '4532 •••• •••• 0366 · 12/28',
        currentStep: 1,
        status: 'STEP_1_PENDING' as const,
        minutesAgo: 4,
        rules: [
          { step: 1, ruleName: 'LUHN_CHECK_16', passed: true, summary: 'The demo identifier passed the Luhn check.' },
          { step: 1, ruleName: 'DATE_MM_YY_VALID', passed: true, summary: 'The month and year are valid and current.' },
        ],
        events: [
          { type: 'SESSION_CREATED', fromStatus: null, toStatus: 'CREATED' as const, step: 1, message: 'Session created.' },
          { type: 'STEP_1_SUBMITTED', fromStatus: 'CREATED' as const, toStatus: 'STEP_1_PENDING' as const, step: 1, message: 'Additional details submitted for review.' },
        ],
      },
      {
        maskedIdentifier: '5412 •••• •••• 8891 · 06/29',
        currentStep: 2,
        status: 'VERIFICATION_PENDING' as const,
        minutesAgo: 9,
        rules: [
          { step: 1, ruleName: 'LUHN_CHECK_16', passed: true, summary: 'The identifier passed the Luhn check.' },
          { step: 1, ruleName: 'DATE_MM_YY_VALID', passed: true, summary: 'The month and year are valid.' },
          { step: 2, ruleName: 'USER_CODE_SUBMITTED', passed: true, summary: 'Confirmation reference submitted for review.' },
        ],
        events: [
          { type: 'SESSION_CREATED', fromStatus: null, toStatus: 'CREATED' as const, step: 1, message: 'Session created.' },
          { type: 'STEP_1_SUBMITTED', fromStatus: 'CREATED' as const, toStatus: 'STEP_1_PENDING' as const, step: 1, message: 'Additional details submitted.' },
          { type: 'ADMIN_APPROVED', fromStatus: 'STEP_1_PENDING' as const, toStatus: 'STEP_1_APPROVED' as const, step: 2, message: 'Additional details approved by the administrator.' },
          { type: 'CODE_SUBMITTED', fromStatus: 'STEP_1_APPROVED' as const, toStatus: 'VERIFICATION_PENDING' as const, step: 2, message: 'Confirmation reference submitted for review.' },
        ],
      },
      {
        maskedIdentifier: '4111 •••• •••• 1111 · 09/27',
        currentStep: 2,
        status: 'SUCCESS' as const,
        minutesAgo: 28,
        completedAt: pastTime(24),
        rules: [
          { step: 1, ruleName: 'LUHN_CHECK_16', passed: true, summary: 'The identifier passed the Luhn check.' },
          { step: 1, ruleName: 'DATE_MM_YY_VALID', passed: true, summary: 'The month and year are valid.' },
          { step: 2, ruleName: 'USER_CODE_SUBMITTED', passed: true, summary: 'Confirmation approved.' },
        ],
        events: [
          { type: 'SESSION_CREATED', fromStatus: null, toStatus: 'CREATED' as const, step: 1, message: 'Session created.' },
          { type: 'STEP_1_SUBMITTED', fromStatus: 'CREATED' as const, toStatus: 'STEP_1_PENDING' as const, step: 1, message: 'Additional details submitted.' },
          { type: 'ADMIN_APPROVED', fromStatus: 'STEP_1_PENDING' as const, toStatus: 'STEP_1_APPROVED' as const, step: 2, message: 'Additional details approved.' },
          { type: 'CODE_SUBMITTED', fromStatus: 'STEP_1_APPROVED' as const, toStatus: 'VERIFICATION_PENDING' as const, step: 2, message: 'Confirmation submitted for review.' },
          { type: 'ADMIN_APPROVE', fromStatus: 'VERIFICATION_PENDING' as const, toStatus: 'SUCCESS' as const, step: 2, message: 'Verification approved by the administrator.' },
        ],
      },
      {
        maskedIdentifier: '4000 •••• •••• 0002 · 03/28',
        currentStep: 0,
        status: 'REJECTED' as const,
        minutesAgo: 42,
        rules: [
          { step: 1, ruleName: 'LUHN_CHECK_16', passed: true, summary: 'The identifier passed the Luhn check.' },
        ],
        events: [
          { type: 'SESSION_CREATED', fromStatus: null, toStatus: 'CREATED' as const, step: 1, message: 'Session created.' },
          { type: 'STEP_1_SUBMITTED', fromStatus: 'CREATED' as const, toStatus: 'STEP_1_PENDING' as const, step: 1, message: 'Additional details submitted.' },
          { type: 'ADMIN_REJECT', fromStatus: 'STEP_1_PENDING' as const, toStatus: 'REJECTED' as const, step: 0, message: 'Session declined after review.' },
        ],
      },
    ];

    for (const item of demoSessions) {
      const created = pastTime(item.minutesAgo);
      const tokenHash = hashToken(generateOpaqueToken());
      await prisma.session.create({
        data: {
          tokenHash,
          maskedIdentifier: item.maskedIdentifier,
          currentStep: item.currentStep,
          status: item.status,
          expiresAt: futureExpiry,
          completedAt: item.completedAt ?? null,
          createdAt: created,
          updatedAt: created,
          validationResults: {
            create: item.rules.map((r) => ({ ...r, createdAt: created })),
          },
          events: {
            create: item.events.map((e, idx) => ({
              ...e,
              createdAt: new Date(created.getTime() + idx * 15_000),
            })),
          },
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        actorType: 'SYSTEM',
        action: 'SEED_INITIALIZED',
        resourceType: 'SYSTEM',
        detailsJson: JSON.stringify({ seededSessions: demoSessions.length }),
      },
    });
  }
}

export async function runExpiredSessionCleanup(): Promise<{ expiredCount: number; purgedCount: number }> {
  const now = new Date();
  let expiredCount = 0;
  let purgedCount = 0;

  const settings = await prisma.settings.findUnique({ where: { id: 'default' } });

  const activeToExpire = await prisma.session.findMany({
    where: {
      status: {
        in: [
          'CREATED',
          'STEP_1_PENDING',
          'STEP_1_APPROVED',
          'STEP_2_PENDING',
          'STEP_2_APPROVED',
          'VERIFICATION_PENDING',
          'RETRY_REQUIRED',
        ],
      },
      expiresAt: { lt: now },
    },
    select: { id: true, status: true, currentStep: true },
  });

  for (const s of activeToExpire) {
    await prisma.$transaction([
      prisma.session.update({
        where: { id: s.id },
        data: { status: 'EXPIRED', verificationCodeHash: null, verificationSalt: null },
      }),
      prisma.sessionEvent.create({
        data: {
          sessionId: s.id,
          type: 'SESSION_EXPIRED',
          fromStatus: s.status,
          toStatus: 'EXPIRED',
          step: s.currentStep,
          message: 'The session expired automatically.',
        },
      }),
    ]);
    expiredCount++;
  }

  if (settings?.autoCleanupEnabled !== false) {
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const deleted = await prisma.session.deleteMany({
      where: {
        status: { in: ['EXPIRED', 'CANCELLED'] },
        updatedAt: { lt: sevenDaysAgo },
      },
    });
    purgedCount = deleted.count;
  }

  return { expiredCount, purgedCount };
}
