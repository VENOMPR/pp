import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import { AdminRole, SessionStatus } from '@prisma/client';
import { prisma, runExpiredSessionCleanup } from './db';
import { widgetCors } from './widgetCors';
import { lookupTicket } from './internalCodes';
import { reviewDetails, reviewInputValue } from '../src/lib/reviewSummary';
import { adminReviewMetadata } from './adminReviewMetadata';
import {
  clearAuthCookie,
  generateOpaqueToken,
  getClientIp,
  globalRateLimiter,
  hashPassword,
  hashSecretWithSalt,
  hashToken,
  setAuthCookie,
  signPayload,
  verifyCsrfAndOrigin,
  verifyPassword,
  verifySignedPayload,
} from './security';
import {
  broadcastAdminNotification,
  broadcastSessionUpdate,
  notifyTestDataCleared,
  notifyWidgetConfigChanged,
  subscribeAdminStream,
  subscribeSessionStream,
  subscribeWidgetConfig,
} from './sse';
import {
  assertTransition,
  resolveAdminDecisionTransition,
  StateTransitionError,
  type SessionStatus as SharedSessionStatus,
} from '../src/lib/stateMachine';
import { maskIdentifier16 } from '../src/lib/luhn';
import {
  additionalInfoSchema,
  adminActionSchema,
  adminBootstrapSchema,
  adminCreateUserSchema,
  adminLoginSchema,
  settingsUpdateSchema,
  verificationSubmitSchema,
} from '../src/lib/validation';
import {
  DEFAULT_WIDGET_FORM_CONFIG,
  getStepConfigByNumber,
  sanitizeWidgetFormConfig,
  usesInternalReview,
  isRequestName,
  validateDynamicStepValues,
  type WidgetFormConfig,
} from '../src/lib/widgetSchema';

const ADMIN_COOKIE_NAME = 'vf_admin_auth';
const SESSION_COOKIE_NAME = 'vf_session_holder';
const ADMIN_SESSION_TTL_SECONDS = 8 * 60 * 60;
const USER_COOKIE_TTL_SECONDS = 24 * 60 * 60;

interface AdminCookiePayload {
  adminId: string;
  role: AdminRole;
  exp: number;
}

interface SessionHolderCookiePayload {
  tokens: Record<string, string>;
}

interface AuthenticatedAdmin {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      admin?: AuthenticatedAdmin;
      widgetSession?: boolean;
    }
  }
}

function serializeUserSession(session: {
  id: string;
  maskedIdentifier: string;
  currentStep: number;
  totalSteps?: number;
  status: SessionStatus;
  correctionTargetStep: number | null;
  correctionReason: string | null;
  verificationExpiresAt: Date | null;
  verificationAttempts: number;
  maxVerificationAttempts: number;
  expiresAt: Date;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: session.id,
    maskedIdentifier: session.maskedIdentifier,
    currentStep: session.currentStep,
    totalSteps: session.totalSteps ?? 2,
    status: session.status,
    correctionTargetStep: session.correctionTargetStep,
    correctionReason: session.correctionReason,
    verificationExpiresAt: session.verificationExpiresAt?.toISOString() ?? null,
    verificationAttempts: session.verificationAttempts,
    maxVerificationAttempts: session.maxVerificationAttempts,
    attemptsRemaining: Math.max(0, session.maxVerificationAttempts - session.verificationAttempts),
    expiresAt: session.expiresAt.toISOString(),
    completedAt: session.completedAt?.toISOString() ?? null,
    createdAt: session.createdAt.toISOString(),
    updatedAt: session.updatedAt.toISOString(),
  };
}

const legacyWidgetDefaults = new Map<string, string>([
  ['VeriFlow confirmation code', 'Kraven confirmation code'],
  ['Enter your internal codes and issue date.', DEFAULT_WIDGET_FORM_CONFIG.step1.description],
  ['Enter the codes and issue date on your VeriFlow record.', DEFAULT_WIDGET_FORM_CONFIG.step1.description],
  ["Verificare solicitare", DEFAULT_WIDGET_FORM_CONFIG.step1.title],
  ["Introdu referința solicitării tale pentru a continua.", DEFAULT_WIDGET_FORM_CONFIG.step1.description],
  ["Referință solicitare", DEFAULT_WIDGET_FORM_CONFIG.step1.fields[0].label],
  ["Continuă", DEFAULT_WIDGET_FORM_CONFIG.step1.buttonText],
  ["Solicitare în curs de verificare", DEFAULT_WIDGET_FORM_CONFIG.step1.waitingTitle],
  ["Referința a fost transmisă. Așteaptă aprobarea administratorului în timp real.", DEFAULT_WIDGET_FORM_CONFIG.step1.waitingDescription],
  ["Confirmare solicitare", DEFAULT_WIDGET_FORM_CONFIG.step2.title],
  ["Introdu codul intern de confirmare al solicitării pentru finalizare.", DEFAULT_WIDGET_FORM_CONFIG.step2.description],
  ["Cod intern confirmare", DEFAULT_WIDGET_FORM_CONFIG.step2.fields[0].label],
  ["Trimite confirmarea", DEFAULT_WIDGET_FORM_CONFIG.step2.buttonText],
  ["Confirmare în așteptare", DEFAULT_WIDGET_FORM_CONFIG.step2.waitingTitle],
  ["Confirmarea este în curs de aprobare finală de către administrator.", DEFAULT_WIDGET_FORM_CONFIG.step2.waitingDescription],
  ["Solicitare confirmată", DEFAULT_WIDGET_FORM_CONFIG.step3.title],
  ["Solicitarea ta nesensibilă a fost verificată și aprobată cu succes.", DEFAULT_WIDGET_FORM_CONFIG.step3.description],
  ["Finalizare", DEFAULT_WIDGET_FORM_CONFIG.step3.buttonText],
  ["Inițiază o nouă solicitare", DEFAULT_WIDGET_FORM_CONFIG.step3.restartButtonText],
]);
const widgetCopyKeys = new Set(['title', 'description', 'label', 'buttonText', 'waitingTitle', 'waitingDescription', 'restartButtonText']);

function parseWidgetConfig(rawJson?: string | null): WidgetFormConfig {
  if (!rawJson) {
    return structuredClone(DEFAULT_WIDGET_FORM_CONFIG);
  }
  try {
    const config = JSON.parse(rawJson, (key, value) =>
      widgetCopyKeys.has(key) && typeof value === 'string' ? legacyWidgetDefaults.get(value) ?? value : value
    );
    const form = sanitizeWidgetFormConfig(config);
    if (form.step1.fields.map(field => field.id).sort().join(',') === 'batch_code,internal_id,issue_month,issue_year') {
      form.step1.fields = structuredClone(DEFAULT_WIDGET_FORM_CONFIG.step1.fields);
    }
    if (form.steps.length === 2 && form.step1.fields.length === 1 && form.step1.fields[0].id === 'reference' &&
        form.step1.fields[0].placeholder === 'REF-00001234' && form.step2.fields.length === 1 &&
        form.step2.fields[0].id === 'confirmation' && form.step2.fields[0].placeholder === 'CONF-2026') {
      form.step1.fields = structuredClone(DEFAULT_WIDGET_FORM_CONFIG.step1.fields);
      form.step1.title = DEFAULT_WIDGET_FORM_CONFIG.step1.title;
      form.step1.description = DEFAULT_WIDGET_FORM_CONFIG.step1.description;
      form.step2.fields = structuredClone(DEFAULT_WIDGET_FORM_CONFIG.step2.fields);
      form.step3.title = 'Success';
    }
    return form;
  } catch {
    return structuredClone(DEFAULT_WIDGET_FORM_CONFIG);
  }
}

function buildDynamicSummary(
  fields: Array<{ id: string; label: string }>,
  normalizedValues: Record<string, string>
): string {
  const nonEmpty = fields
    .map((f) => normalizedValues[f.id])
    .filter((v): v is string => Boolean(v && v.length > 0));
  if (nonEmpty.length === 0) return 'REQUEST';
  const joined = nonEmpty.slice(0, 2).join(' · ');
  return joined.length > 48 ? `${joined.slice(0, 45)}...` : joined;
}

function hasDynamicFieldsBody(body: unknown): body is { fields: Record<string, string> } {
  return Boolean(
    body &&
      typeof body === 'object' &&
      'fields' in body &&
      (body as { fields?: unknown }).fields &&
      typeof (body as { fields?: unknown }).fields === 'object' &&
      !Array.isArray((body as { fields?: unknown }).fields)
  );
}

const INTERNAL_REVIEW = 'internal-review';

function missingRequestName(config: WidgetFormConfig, fields: Record<string, unknown>) {
  return config.step1.fields.some(field => field.id === 'request_name' && field.required) &&
    !isRequestName(reviewInputValue(fields, 'request_name') ?? fields.requestName);
}

function getSessionHolderTokens(req: Request): Record<string, string> {
  const raw = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const parsed = verifySignedPayload<SessionHolderCookiePayload>(raw);
  if (!parsed || typeof parsed.tokens !== 'object' || parsed.tokens === null) {
    return {};
  }
  return parsed.tokens;
}

function setSessionHolderTokens(res: Response, tokens: Record<string, string>): void {
  const entries = Object.entries(tokens).slice(-10);
  const compact = Object.fromEntries(entries);
  const signed = signPayload<SessionHolderCookiePayload>({ tokens: compact });
  setAuthCookie(res, SESSION_COOKIE_NAME, signed, USER_COOKIE_TTL_SECONDS);
}

async function resolveSessionForHolder(
  req: Request,
  sessionId: string
): Promise<
  | { ok: false; errorStatus: number; errorMessage: string }
  | { ok: true; session: NonNullable<Awaited<ReturnType<typeof prisma.session.findUnique>>> }
> {
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session) {
    return { ok: false, errorStatus: 404, errorMessage: 'Session not found.' };
  }

  const rawToken = req.widgetSession
    ? /^Bearer ([a-f0-9]{64})$/i.exec(req.get('Authorization') ?? '')?.[1]
    : getSessionHolderTokens(req)[sessionId];
  if (!rawToken || hashToken(rawToken) !== session.tokenHash) {
    return {
      ok: false,
      errorStatus: 403,
      errorMessage: 'You do not have access to this session.',
    };
  }

  // Enforce automatic expiration on read/action
  const now = new Date();
  const isOverallExpired =
    session.expiresAt < now &&
    !['SUCCESS', 'REJECTED', 'EXPIRED', 'CANCELLED'].includes(session.status);
  const isVerificationExpired =
    session.status === 'VERIFICATION_PENDING' &&
    session.verificationExpiresAt !== null &&
    session.verificationExpiresAt < now;

  if (isOverallExpired || isVerificationExpired) {
    const expiredSession = await prisma.$transaction(async (tx) => {
      const updated = await tx.session.update({
        where: { id: session.id },
        data: {
          status: 'EXPIRED',
          verificationCodeHash: null,
          verificationSalt: null,
        },
      });
      await tx.sessionEvent.create({
        data: {
          sessionId: session.id,
          type: 'SESSION_EXPIRED',
          fromStatus: session.status,
          toStatus: 'EXPIRED',
          step: session.currentStep,
          message: isVerificationExpired
            ? 'The confirmation reference has expired.'
            : 'The session has expired.',
        },
      });
      return updated;
    });

    broadcastSessionUpdate({
      sessionId: expiredSession.id,
      status: 'EXPIRED',
      currentStep: expiredSession.currentStep,
      correctionTargetStep: expiredSession.correctionTargetStep,
      correctionReason: expiredSession.correctionReason,
      updatedAt: expiredSession.updatedAt.toISOString(),
      eventMessage: 'The session has expired.',
    });

    return { ok: true, session: expiredSession };
  }

  return { ok: true, session };
}

async function resolveAuthenticatedAdmin(req: Request): Promise<AuthenticatedAdmin | null> {
  const raw = req.cookies?.[ADMIN_COOKIE_NAME] as string | undefined;
  const payload = verifySignedPayload<AdminCookiePayload>(raw);
  if (!payload || payload.exp < Date.now()) {
    return null;
  }

  const admin = await prisma.admin.findUnique({
    where: { id: payload.adminId },
    select: { id: true, email: true, name: true, role: true, isActive: true },
  });

  if (!admin || !admin.isActive) {
    return null;
  }

  return {
    id: admin.id,
    email: admin.email,
    name: admin.name,
    role: admin.role,
  };
}

async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  const admin = await resolveAuthenticatedAdmin(req);
  if (!admin) {
    res.status(401).json({ error: 'Administrator sign-in required.' });
    return;
  }
  req.admin = admin;
  next();
}

function requireRole(allowedRoles: AdminRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.admin || !allowedRoles.includes(req.admin.role)) {
      res.status(403).json({
        error: 'You do not have permission for this action.',
      });
      return;
    }
    next();
  };
}

function rateLimitMiddleware(bucket: string, defaultLimit: number, windowMs = 60_000) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const ip = getClientIp(req);
    let limit = defaultLimit;
    if (bucket === 'general') {
      const settings = await prisma.settings.findUnique({ where: { id: 'default' } });
      if (settings) {
        limit = settings.rateLimitPerMinute;
      }
    }
    const result = globalRateLimiter.check(`${bucket}:${ip}`, limit, windowMs);
    res.setHeader('X-RateLimit-Remaining', String(result.remaining));
    if (!result.allowed) {
      res.status(429).json({
        error: 'Too many requests. Try again shortly.',
      });
      return;
    }
    next();
  };
}

export function createApiApp(): express.Express {
  const app = express();

  app.set('trust proxy', 1);
  app.use(cookieParser());
  const parseJson = express.json({ limit: '100kb' });
  app.use((req, res, next) => {
    if (req.method === 'PUT' && /^\/api\/admin\/widget-config\/?$/i.test(req.path)) return next();
    return parseJson(req, res, next);
  });

  // Security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Apply CSRF & Origin validation on API mutations
  app.use('/api/widget', widgetCors(process.env.WIDGET_ALLOWED_ORIGINS));
  app.use('/api', verifyCsrfAndOrigin);

  // SEO endpoints
  app.get('/robots.txt', (req, res) => {
    const baseUrl =
      process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    res.type('text/plain');
    res.send(
      [
        'User-agent: *',
        'Allow: /',
        'Allow: /securitate',
        'Allow: /termeni',
        'Disallow: /admin',
        'Disallow: /admin/',
        'Disallow: /session/',
        'Disallow: /api/',
        `Sitemap: ${baseUrl.replace(/\/$/, '')}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = (
      process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host') || 'localhost:3000'}`
    ).replace(/\/$/, '');
    const nowIso = new Date().toISOString();
    res.type('application/xml');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${nowIso}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${baseUrl}/securitate</loc>
    <lastmod>${nowIso}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>
  <url>
    <loc>${baseUrl}/termeni</loc>
    <lastmod>${nowIso}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>
</urlset>`);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/widget/config', async (_req, res) => {
    const settings = await prisma.settings.findUnique({ where: { id: 'default' } });
    const config = parseWidgetConfig(settings?.widgetConfigJson);
    if (settings?.updatedAt) {
      config.updatedAt = settings.updatedAt.toISOString();
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ config });
  });

  app.get('/api/widget/config/stream', (req, res) => {
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
    });
    const unsubscribe = subscribeWidgetConfig(res);
    req.on('close', unsubscribe);
    res.write(': connected\n\n');
  });

  // =========================================================================
  // USER SESSION ROUTES
  // =========================================================================

  const sessions = express.Router();
  app.use('/api/sessions', sessions);
  app.use('/api/widget/sessions', (req, _res, next) => {
    req.widgetSession = true;
    next();
  }, sessions);

  sessions.post(['/', '/:id/step-1', '/:id/steps/:stepNumber/submit'], (req, res, next) => {
    if (req.widgetSession && !hasDynamicFieldsBody(req.body)) {
      res.status(400).json({ error: 'The widget form fields are missing.' });
      return;
    }
    next();
  });

  sessions.post('/', rateLimitMiddleware('general', 60), async (req, res) => {
    const settings = await prisma.settings.findUnique({ where: { id: 'default' } });
    const ttlMinutes = settings?.sessionExpirationMinutes ?? 30;
    const maxAttempts = settings?.maxVerificationAttempts ?? 3;

    let fingerprint: string | null = null;
    let maskedIdentifier = '';
    let totalSteps = 2;
    let validationRows: Array<{ step: number; ruleName: string; passed: boolean; summary: string }> = [];
    let submittedFieldsMeta: Array<{ id: string; label: string; value: string }> | null = null;
    let reviewRows: ReturnType<typeof reviewDetails> | undefined;

    if (hasDynamicFieldsBody(req.body)) {
      const widgetConfig = parseWidgetConfig(settings?.widgetConfigJson);
      totalSteps = Math.max(1, Math.min(5, widgetConfig.steps.length));
      const step1Config = getStepConfigByNumber(widgetConfig, 1);
      if (usesInternalReview(widgetConfig)) {
        if (missingRequestName(widgetConfig, req.body.fields)) {
          res.status(400).json({ error: 'Enter a request name using letters, spaces or hyphens.' });
          return;
        }
        fingerprint = INTERNAL_REVIEW;
        maskedIdentifier = 'Request ' + crypto.randomBytes(6).toString('hex').toUpperCase();
        reviewRows = reviewDetails(req.body.fields, step1Config.fields);
      } else {
        const rawFields: Record<string, string> = {};
        for (const [k, v] of Object.entries(req.body.fields)) {
          if (typeof v === 'string') {
            rawFields[k] = v;
          }
        }
        const check = validateDynamicStepValues(step1Config, rawFields);
        if (!check.valid) {
          const firstErr = Object.values(check.fieldErrors).find(Boolean) || 'Invalid information.';
          res.status(400).json({
            error: firstErr,
            fieldErrors: check.fieldErrors,
          });
          return;
        }

        maskedIdentifier = buildDynamicSummary(step1Config.fields, check.normalizedValues);
        validationRows = check.validationResults.map((r) => ({
          step: 1,
          ruleName: r.ruleName,
          passed: r.passed,
          summary: r.summary,
        }));
        submittedFieldsMeta = step1Config.fields.map((f) => ({
          id: f.id,
          label: f.label,
          value: check.normalizedValues[f.id] ?? '',
        }));
      }
    } else {
      const parsed = additionalInfoSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid additional details.',
          issues: parsed.error.issues,
        });
        return;
      }
      maskedIdentifier = `${maskIdentifier16(parsed.data.identifier)} · ${parsed.data.expiryDate}`;
      validationRows = [
        {
          step: 1,
          ruleName: 'LUHN_CHECK_16',
          passed: true,
          summary: 'The 16-digit demo identifier passed the Luhn check.',
        },
        {
          step: 1,
          ruleName: 'DATE_MM_YY_VALID',
          passed: true,
          summary: 'The month and year are valid.',
        },
      ];
    }

    const rawToken = generateOpaqueToken();
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

    assertTransition('CREATED', 'STEP_1_PENDING');

    const session = await prisma.$transaction(async (tx) => {
      const created = await tx.session.create({
        data: {
          tokenHash,
          identifierFingerprint: fingerprint,
          maskedIdentifier,
          currentStep: 1,
          totalSteps,
          status: 'STEP_1_PENDING',
          maxVerificationAttempts: maxAttempts,
          expiresAt,
          validationResults: {
            create: validationRows,
          },
          events: {
            create: [
              {
                type: 'SESSION_CREATED',
                fromStatus: null,
                toStatus: 'CREATED',
                step: 1,
                message: 'Session created.',
              },
              {
                type: 'STEP_1_SUBMITTED',
                fromStatus: 'CREATED',
                toStatus: 'STEP_1_PENDING',
                step: 1,
                message: 'Additional details submitted for review.',
                metadataJson: reviewRows ? JSON.stringify({ reviewDetails: reviewRows }) : submittedFieldsMeta
                  ? JSON.stringify({ fields: submittedFieldsMeta })
                  : null,
              },
            ],
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorType: 'USER',
          sessionId: created.id,
          action: 'SESSION_CREATED',
          resourceType: 'SESSION',
          resourceId: created.id,
          detailsJson: JSON.stringify({ maskedIdentifier }),
          ipAddress: getClientIp(req),
          userAgent: req.get('user-agent')?.slice(0, 200) ?? null,
        },
      });

      return created;
    });

    if (!req.widgetSession) {
      const holderTokens = getSessionHolderTokens(req);
      holderTokens[session.id] = rawToken;
      setSessionHolderTokens(res, holderTokens);
    }

    broadcastAdminNotification({
      id: generateOpaqueToken().slice(0, 12),
      type: 'SESSION_CREATED',
      sessionId: session.id,
      maskedIdentifier: session.maskedIdentifier,
      status: 'STEP_1_PENDING',
      message: `New session ${session.maskedIdentifier} is awaiting review.`,
      createdAt: new Date().toISOString(),
    });

    broadcastSessionUpdate({
      sessionId: session.id,
      status: 'STEP_1_PENDING',
      currentStep: session.currentStep,
      totalSteps: session.totalSteps,
      correctionTargetStep: session.correctionTargetStep,
      correctionReason: session.correctionReason,
      updatedAt: session.updatedAt.toISOString(),
    });

    res.status(201).json({
      session: serializeUserSession(session),
      ...(req.widgetSession && { sessionToken: rawToken }),
    });
  });

  sessions.get('/:id', async (req, res) => {
    const resolved = await resolveSessionForHolder(req, req.params.id);
    if (!resolved.ok) {
      res.status(resolved.errorStatus).json({ error: resolved.errorMessage });
      return;
    }

    const events = await prisma.sessionEvent.findMany({
      where: { sessionId: resolved.session.id },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        type: true,
        fromStatus: true,
        toStatus: true,
        step: true,
        message: true,
        createdAt: true,
      },
    });

    res.json({
      session: serializeUserSession(resolved.session),
      events: events.map((e) => ({ ...e, createdAt: e.createdAt.toISOString() })),
    });
  });

  sessions.post('/:id/step-1', rateLimitMiddleware('general', 60), async (req, res) => {
    const resolved = await resolveSessionForHolder(req, req.params.id);
    if (!resolved.ok) {
      res.status(resolved.errorStatus).json({ error: resolved.errorMessage });
      return;
    }

    const session = resolved.session;
    if (session.status !== 'RETRY_REQUIRED' || session.correctionTargetStep !== 1) {
      res.status(409).json({
        error: 'Additional details cannot be resubmitted at this point.',
      });
      return;
    }

    if ((session.identifierFingerprint === INTERNAL_REVIEW || session.identifierFingerprint?.startsWith('vf:')) && !hasDynamicFieldsBody(req.body)) {
      res.status(400).json({ error: 'The widget form is missing.' });
      return;
    }
    let fingerprint: string | null = null;
    let maskedIdentifier = '';
    let validationRows: Array<{
      sessionId: string;
      step: number;
      ruleName: string;
      passed: boolean;
      summary: string;
    }> = [];
    let submittedFieldsMeta: Array<{ id: string; label: string; value: string }> | null = null;
    let reviewRows: ReturnType<typeof reviewDetails> | undefined;

    if (hasDynamicFieldsBody(req.body)) {
      const settings = await prisma.settings.findUnique({ where: { id: 'default' } });
      const widgetConfig = parseWidgetConfig(settings?.widgetConfigJson);
      const step1Config = getStepConfigByNumber(widgetConfig, 1);
      if (usesInternalReview(widgetConfig) || session.identifierFingerprint === INTERNAL_REVIEW || session.identifierFingerprint?.startsWith('vf:')) {
        if (missingRequestName(widgetConfig, req.body.fields)) {
          res.status(400).json({ error: 'Enter a request name using letters, spaces or hyphens.' });
          return;
        }
        fingerprint = INTERNAL_REVIEW;
        maskedIdentifier = session.maskedIdentifier;
        reviewRows = reviewDetails(req.body.fields, step1Config.fields);
      } else {
        const rawFields: Record<string, string> = {};
        for (const [k, v] of Object.entries(req.body.fields)) {
          if (typeof v === 'string') {
            rawFields[k] = v;
          }
        }
        const check = validateDynamicStepValues(step1Config, rawFields);
        if (!check.valid) {
          const firstErr = Object.values(check.fieldErrors).find(Boolean) || 'Invalid information.';
          res.status(400).json({
            error: firstErr,
            fieldErrors: check.fieldErrors,
          });
          return;
        }

        maskedIdentifier = buildDynamicSummary(step1Config.fields, check.normalizedValues);
        validationRows = check.validationResults.map((r) => ({
          sessionId: session.id,
          step: 1,
          ruleName: r.ruleName,
          passed: r.passed,
          summary: r.summary,
        }));
        submittedFieldsMeta = step1Config.fields.map((f) => ({
          id: f.id,
          label: f.label,
          value: check.normalizedValues[f.id] ?? '',
        }));
      }
    } else {
      const parsed = additionalInfoSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid additional details.',
        });
        return;
      }
      maskedIdentifier = `${maskIdentifier16(parsed.data.identifier)} · ${parsed.data.expiryDate}`;
      validationRows = [
        {
          sessionId: session.id,
          step: 1,
          ruleName: 'LUHN_CHECK_RESUBMIT',
          passed: true,
          summary: 'Updated details passed the identifier and date checks.',
        },
      ];
    }

    assertTransition(session.status as SharedSessionStatus, 'STEP_1_PENDING');

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.session.update({
        where: { id: session.id },
        data: {
          maskedIdentifier,
          identifierFingerprint: fingerprint,
          currentStep: 1,
          status: 'STEP_1_PENDING',
          correctionTargetStep: null,
          correctionReason: null,
        },
      });

      await tx.validationResult.createMany({
        data: validationRows,
      });

      await tx.sessionEvent.create({
        data: {
          sessionId: session.id,
          type: 'STEP_1_RESUBMITTED',
          fromStatus: session.status,
          toStatus: 'STEP_1_PENDING',
          step: 1,
          message: 'Corrected details submitted for review.',
          metadataJson: reviewRows ? JSON.stringify({ reviewDetails: reviewRows }) : submittedFieldsMeta
            ? JSON.stringify({ fields: submittedFieldsMeta })
            : null,
        },
      });

      return next;
    });

    broadcastSessionUpdate({
      sessionId: updated.id,
      status: 'STEP_1_PENDING',
      currentStep: updated.currentStep,
      correctionTargetStep: null,
      correctionReason: null,
      updatedAt: updated.updatedAt.toISOString(),
    });

    broadcastAdminNotification({
      id: generateOpaqueToken().slice(0, 12),
      type: 'STEP_SUBMITTED',
      sessionId: updated.id,
      maskedIdentifier: updated.maskedIdentifier,
      status: 'STEP_1_PENDING',
      message: `Corrected details submitted for ${updated.maskedIdentifier}.`,
      createdAt: new Date().toISOString(),
    });

    res.json({ session: serializeUserSession(updated) });
  });

  async function handleStepSubmission(req: Request, res: Response, requestedStepNum?: number): Promise<void> {
    const resolved = await resolveSessionForHolder(req, req.params.id);
    if (!resolved.ok) {
      res.status(resolved.errorStatus).json({ error: resolved.errorMessage });
      return;
    }

    const session = resolved.session;
    const totalSteps = Math.max(1, session.totalSteps ?? 2);
    const stepNumber = requestedStepNum ?? Math.max(2, session.currentStep);

    if (stepNumber < 2 || stepNumber > totalSteps) {
      res.status(400).json({ error: 'Invalid step for this session.' });
      return;
    }

    const canSubmitStep =
      (stepNumber === 2 && session.status === 'STEP_1_APPROVED') ||
      (stepNumber > 2 && session.status === 'STEP_2_APPROVED' && session.currentStep === stepNumber) ||
      (session.status === 'RETRY_REQUIRED' &&
        (session.correctionTargetStep ?? session.currentStep) === stepNumber);

    if (!canSubmitStep) {
      res.status(409).json({
        error: 'This step cannot be submitted in the current session state.',
      });
      return;
    }

    const isFinalStep = stepNumber >= totalSteps;
    if (isFinalStep && session.identifierFingerprint?.startsWith('vf:')) {
      const expected = await lookupTicket(session.identifierFingerprint.slice(3));
      const proof = hasDynamicFieldsBody(req.body) ? req.body.fields.confirmationProof : null;
      const settings = await prisma.settings.findUnique({ where: { id: 'default' } });
      const step = getStepConfigByNumber(parseWidgetConfig(settings?.widgetConfigJson), stepNumber);
      const submittedFields = hasDynamicFieldsBody(req.body) ? reviewDetails(req.body.fields, step.fields) : [];
      const passed = Boolean(expected && expected === proof);
      const status = passed ? 'SUCCESS' : 'REJECTED';
      const reason = passed ? null : 'The confirmation code did not match this record.';
      const updated = await prisma.$transaction(async tx => {
        const change = await tx.session.updateMany({
          where: { id: session.id, status: session.status, updatedAt: session.updatedAt },
          data: { status, currentStep: stepNumber, correctionReason: reason, completedAt: new Date(),
            correctionTargetStep: null, verificationAttempts: { increment: 1 } },
        });
        if (change.count === 0) return null;
        await tx.sessionEvent.create({ data: {
          sessionId: session.id, type: 'INTERNAL_CODE_CHECKED', fromStatus: session.status,
          toStatus: status, step: stepNumber, message: passed ? 'Internal code confirmed.' : reason!,
          metadataJson: submittedFields.length ? JSON.stringify({ reviewDetails: submittedFields }) : null,
        } });
        return tx.session.findUniqueOrThrow({ where: { id: session.id } });
      });
      if (!updated) {
        res.status(409).json({ error: 'The session has changed. Check its current status.' });
        return;
      }
      broadcastSessionUpdate({ sessionId: session.id, status, currentStep: stepNumber,
        correctionTargetStep: null, correctionReason: reason, updatedAt: updated.updatedAt.toISOString() });
      res.json({ session: serializeUserSession(updated) });
      return;
    }
    let secretInput = '';
    let stepValidationRows: Array<{
      sessionId: string;
      step: number;
      ruleName: string;
      passed: boolean;
      summary: string;
    }> = [];
    let stepFieldsMeta: Array<{ id: string; label: string; value: string }> | null = null;
    let reviewRows: ReturnType<typeof reviewDetails> | undefined;

    if (session.identifierFingerprint === INTERNAL_REVIEW) {
      if (!hasDynamicFieldsBody(req.body)) {
        res.status(400).json({ error: 'The widget form is missing.' });
        return;
      }
      const settings = await prisma.settings.findUnique({ where: { id: 'default' } });
      const step = getStepConfigByNumber(parseWidgetConfig(settings?.widgetConfigJson), stepNumber);
      reviewRows = reviewDetails(req.body.fields, step.fields);
    } else if (hasDynamicFieldsBody(req.body)) {
      const settings = await prisma.settings.findUnique({ where: { id: 'default' } });
      const widgetConfig = parseWidgetConfig(settings?.widgetConfigJson);
      const stepConfig = getStepConfigByNumber(widgetConfig, stepNumber);
      const rawFields: Record<string, string> = {};
      for (const [k, v] of Object.entries(req.body.fields)) {
        if (typeof v === 'string') {
          rawFields[k] = v;
        }
      }
      const check = validateDynamicStepValues(stepConfig, rawFields);
      if (!check.valid) {
        const firstErr = Object.values(check.fieldErrors).find(Boolean) || 'Invalid information.';
        res.status(400).json({
          error: firstErr,
          fieldErrors: check.fieldErrors,
        });
        return;
      }
      secretInput = JSON.stringify(check.normalizedValues);
      stepValidationRows = check.validationResults.map((r) => ({
        sessionId: session.id,
        step: stepNumber,
        ruleName: r.ruleName,
        passed: r.passed,
        summary: r.summary,
      }));
      stepFieldsMeta = stepConfig.fields.map((f) => ({
        id: f.id,
        label: f.label,
        value: check.normalizedValues[f.id] ?? '',
      }));
    } else {
      const parsed = verificationSubmitSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid confirmation reference.',
        });
        return;
      }
      secretInput = parsed.data.code;
      stepValidationRows = [
        {
          sessionId: session.id,
          step: stepNumber,
          ruleName: 'USER_CODE_SUBMITTED',
          passed: true,
          summary: `Confirmation reference (${parsed.data.code.length} characters) submitted for review.`,
        },
      ];
    }

    const nextAttemptCount = isFinalStep ? session.verificationAttempts + 1 : session.verificationAttempts;
    if (isFinalStep && nextAttemptCount > session.maxVerificationAttempts) {
      assertTransition(session.status as SharedSessionStatus, 'REJECTED');
      const rejected = await prisma.$transaction(async (tx) => {
        const next = await tx.session.update({
          where: { id: session.id },
          data: {
            status: 'REJECTED',
            verificationCodeHash: null,
            verificationSalt: null,
            correctionReason: 'Attempt limit exceeded.',
          },
        });
        await tx.sessionEvent.create({
          data: {
            sessionId: session.id,
            type: 'VERIFICATION_FAILED_LIMIT',
            fromStatus: session.status,
            toStatus: 'REJECTED',
            step: stepNumber,
            message: 'Submission limit reached. The session was declined.',
          },
        });
        return next;
      });

      broadcastSessionUpdate({
        sessionId: rejected.id,
        status: 'REJECTED',
        currentStep: stepNumber,
        totalSteps,
        correctionTargetStep: null,
        correctionReason: rejected.correctionReason,
        updatedAt: rejected.updatedAt.toISOString(),
      });

      res.status(400).json({
        error: 'The maximum number of attempts was exceeded.',
        session: serializeUserSession(rejected),
      });
      return;
    }

    const targetStatus: SharedSessionStatus = isFinalStep ? 'VERIFICATION_PENDING' : 'STEP_2_PENDING';
    assertTransition(session.status as SharedSessionStatus, targetStatus);

    const salt = isFinalStep && secretInput ? crypto.randomBytes(16).toString('hex') : null;
    const codeHash = salt ? hashSecretWithSalt(secretInput, salt) : null;

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.session.update({
        where: { id: session.id },
        data: {
          currentStep: stepNumber,
          status: targetStatus,
          correctionTargetStep: null,
          correctionReason: null,
          verificationAttempts: nextAttemptCount,
          ...(isFinalStep ? { verificationCodeHash: codeHash, verificationSalt: salt } : {}),
        },
      });

      await tx.validationResult.createMany({
        data: stepValidationRows,
      });

      await tx.sessionEvent.create({
        data: {
          sessionId: session.id,
          type: isFinalStep ? 'CODE_SUBMITTED' : `STEP_${stepNumber}_SUBMITTED`,
          fromStatus: session.status,
          toStatus: targetStatus,
          step: stepNumber,
          message: isFinalStep
            ? `Confirmation submitted for review (attempt ${nextAttemptCount} of ${session.maxVerificationAttempts}).`
            : `Step ${stepNumber} submitted for review.`,
          metadataJson: reviewRows ? JSON.stringify({ reviewDetails: reviewRows }) : stepFieldsMeta ? JSON.stringify({ fields: stepFieldsMeta }) : null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorType: 'USER',
          sessionId: session.id,
          action: isFinalStep ? 'USER_CODE_SUBMITTED' : `USER_STEP_${stepNumber}_SUBMITTED`,
          resourceType: 'SESSION',
          resourceId: session.id,
          detailsJson: JSON.stringify({ step: stepNumber, attempt: nextAttemptCount }),
          ipAddress: getClientIp(req),
        },
      });

      return next;
    });

    broadcastSessionUpdate({
      sessionId: updated.id,
      status: targetStatus,
      currentStep: stepNumber,
      totalSteps,
      correctionTargetStep: null,
      correctionReason: null,
      updatedAt: updated.updatedAt.toISOString(),
    });

    broadcastAdminNotification({
      id: generateOpaqueToken().slice(0, 12),
      type: 'STEP_SUBMITTED',
      sessionId: updated.id,
      maskedIdentifier: updated.maskedIdentifier,
      status: targetStatus,
      message: `Step ${stepNumber} of ${totalSteps} submitted for ${updated.maskedIdentifier}. Review is pending.`,
      createdAt: new Date().toISOString(),
    });

    res.json({ session: serializeUserSession(updated) });
  }

  sessions.post(
    '/:id/steps/:stepNumber/submit',
    rateLimitMiddleware('verification_attempt', 20),
    async (req, res) => {
      const stepNum = Number(req.params.stepNumber);
      if (!Number.isInteger(stepNum) || stepNum < 2 || stepNum > 5) {
        res.status(400).json({ error: 'Invalid step number.' });
        return;
      }
      await handleStepSubmission(req, res, stepNum);
    }
  );

  app.post(
    '/api/sessions/:id/verification/submit',
    rateLimitMiddleware('verification_attempt', 20),
    async (req, res) => {
      await handleStepSubmission(req, res);
    }
  );

  sessions.post('/:id/cancel', async (req, res) => {
    const resolved = await resolveSessionForHolder(req, req.params.id);
    if (!resolved.ok) {
      res.status(resolved.errorStatus).json({ error: resolved.errorMessage });
      return;
    }

    const session = resolved.session;
    try {
      assertTransition(session.status as SharedSessionStatus, 'CANCELLED');
    } catch (err) {
      res.status(409).json({
        error: err instanceof StateTransitionError ? err.message : 'This session cannot be cancelled.',
      });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.session.update({
        where: { id: session.id },
        data: {
          status: 'CANCELLED',
          verificationCodeHash: null,
          verificationSalt: null,
        },
      });
      await tx.sessionEvent.create({
        data: {
          sessionId: session.id,
          type: 'USER_CANCELLED',
          fromStatus: session.status,
          toStatus: 'CANCELLED',
          step: session.currentStep,
          message: 'Session cancelled by the user.',
        },
      });
      return next;
    });

    broadcastSessionUpdate({
      sessionId: updated.id,
      status: 'CANCELLED',
      currentStep: updated.currentStep,
      correctionTargetStep: null,
      correctionReason: null,
      updatedAt: updated.updatedAt.toISOString(),
    });

    res.json({ session: serializeUserSession(updated) });
  });

  app.get('/api/sse/sessions/:id', async (req, res) => {
    const resolved = await resolveSessionForHolder(req, req.params.id);
    if (!resolved.ok) {
      res.status(resolved.errorStatus).json({ error: resolved.errorMessage });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const s = resolved.session;
    res.write(
      `event: session_update\ndata: ${JSON.stringify({
        sessionId: s.id,
        status: s.status,
        currentStep: s.currentStep,
        totalSteps: s.totalSteps ?? 2,
        correctionTargetStep: s.correctionTargetStep,
        correctionReason: s.correctionReason,
        updatedAt: s.updatedAt.toISOString(),
      })}\n\n`
    );

    const unsubscribe = subscribeSessionStream(s.id, res);
    req.on('close', unsubscribe);
  });

  // =========================================================================
  // ADMIN AUTH ROUTES
  // =========================================================================

  app.get('/api/admin/auth/status', async (req, res) => {
    const adminCount = await prisma.admin.count();
    const envPasswordConfigured = Boolean(process.env.ADMIN_INITIAL_PASSWORD?.trim());
    const currentAdmin = await resolveAuthenticatedAdmin(req);

    res.json({
      needsBootstrap: adminCount === 0 && !envPasswordConfigured,
      authenticated: Boolean(currentAdmin),
      admin: currentAdmin,
    });
  });

  app.post('/api/admin/auth/bootstrap', rateLimitMiddleware('admin_auth', 10), async (req, res) => {
    const existingCount = await prisma.admin.count();
    const envPasswordConfigured = Boolean(process.env.ADMIN_INITIAL_PASSWORD?.trim());

    if (existingCount > 0 || envPasswordConfigured) {
      res.status(409).json({
        error: 'Administrator setup is already complete.',
      });
      return;
    }

    const parsed = adminBootstrapSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid administrator setup details.',
      });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const created = await prisma.$transaction(async (tx) => {
      const countInsideTx = await tx.admin.count();
      if (countInsideTx > 0) {
        return null;
      }

      const admin = await tx.admin.create({
        data: {
          email,
          name: parsed.data.name,
          passwordHash: hashPassword(parsed.data.password),
          role: 'SUPER_ADMIN',
          isActive: true,
          lastLoginAt: new Date(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorType: 'ADMIN',
          adminId: admin.id,
          action: 'ADMIN_BOOTSTRAPPED',
          resourceType: 'ADMIN',
          resourceId: admin.id,
          detailsJson: JSON.stringify({ email: admin.email, role: admin.role }),
          ipAddress: getClientIp(req),
          userAgent: req.get('user-agent')?.slice(0, 200) ?? null,
        },
      });

      return admin;
    });

    if (!created) {
      res.status(409).json({
        error: 'An administrator account already exists.',
      });
      return;
    }

    const signed = signPayload<AdminCookiePayload>({
      adminId: created.id,
      role: created.role,
      exp: Date.now() + ADMIN_SESSION_TTL_SECONDS * 1000,
    });
    setAuthCookie(res, ADMIN_COOKIE_NAME, signed, ADMIN_SESSION_TTL_SECONDS);

    res.status(201).json({
      admin: {
        id: created.id,
        email: created.email,
        name: created.name,
        role: created.role,
      },
    });
  });

  app.post('/api/admin/auth/login', rateLimitMiddleware('admin_auth', 12), async (req, res) => {
    const parsed = adminLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid sign-in details.',
      });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const admin = await prisma.admin.findUnique({ where: { email } });
    if (!admin || !admin.isActive || !verifyPassword(parsed.data.password, admin.passwordHash)) {
      await prisma.auditLog.create({
        data: {
          actorType: 'ADMIN',
          action: 'ADMIN_LOGIN_FAILED',
          resourceType: 'ADMIN',
          detailsJson: JSON.stringify({ email }),
          ipAddress: getClientIp(req),
          userAgent: req.get('user-agent')?.slice(0, 200) ?? null,
        },
      });
      res.status(401).json({ error: 'Incorrect email or password.' });
      return;
    }

    await prisma.$transaction([
      prisma.admin.update({
        where: { id: admin.id },
        data: { lastLoginAt: new Date() },
      }),
      prisma.auditLog.create({
        data: {
          actorType: 'ADMIN',
          adminId: admin.id,
          action: 'ADMIN_LOGIN_SUCCESS',
          resourceType: 'ADMIN',
          resourceId: admin.id,
          ipAddress: getClientIp(req),
          userAgent: req.get('user-agent')?.slice(0, 200) ?? null,
        },
      }),
    ]);

    const signed = signPayload<AdminCookiePayload>({
      adminId: admin.id,
      role: admin.role,
      exp: Date.now() + ADMIN_SESSION_TTL_SECONDS * 1000,
    });
    setAuthCookie(res, ADMIN_COOKIE_NAME, signed, ADMIN_SESSION_TTL_SECONDS);

    res.json({
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        role: admin.role,
      },
    });
  });

  app.post('/api/admin/auth/logout', async (req, res) => {
    const admin = await resolveAuthenticatedAdmin(req);
    if (admin) {
      await prisma.auditLog.create({
        data: {
          actorType: 'ADMIN',
          adminId: admin.id,
          action: 'ADMIN_LOGOUT',
          resourceType: 'ADMIN',
          resourceId: admin.id,
          ipAddress: getClientIp(req),
        },
      });
    }
    clearAuthCookie(res, ADMIN_COOKIE_NAME);
    res.json({ ok: true });
  });

  // =========================================================================
  // PROTECTED ADMIN DASHBOARD ROUTES
  // =========================================================================

  app.get('/api/admin/stats', requireAdmin, requireRole(['SUPER_ADMIN', 'AUDITOR']), async (_req, res) => {
    await runExpiredSessionCleanup();

    const grouped = await prisma.session.groupBy({
      by: ['status'],
      _count: { _all: true },
    });

    const counts: Record<string, number> = {};
    let total = 0;
    for (const row of grouped) {
      counts[row.status] = row._count._all;
      total += row._count._all;
    }

    const pendingCount =
      (counts.STEP_1_PENDING ?? 0) +
      (counts.STEP_2_PENDING ?? 0) +
      (counts.VERIFICATION_PENDING ?? 0);
    const activeCount =
      (counts.CREATED ?? 0) +
      (counts.STEP_1_PENDING ?? 0) +
      (counts.STEP_1_APPROVED ?? 0) +
      (counts.STEP_2_PENDING ?? 0) +
      (counts.STEP_2_APPROVED ?? 0) +
      (counts.VERIFICATION_PENDING ?? 0) +
      (counts.RETRY_REQUIRED ?? 0);
    const successCount = counts.SUCCESS ?? 0;
    const rejectedCount = counts.REJECTED ?? 0;
    const expiredOrCancelled = (counts.EXPIRED ?? 0) + (counts.CANCELLED ?? 0);
    const closedTotal = successCount + rejectedCount + expiredOrCancelled;
    const successRate = closedTotal > 0 ? Math.round((successCount / closedTotal) * 100) : 0;

    res.json({
      total,
      activeCount,
      pendingCount,
      successCount,
      rejectedCount,
      expiredOrCancelled,
      successRate,
      breakdown: counts,
    });
  });

  app.delete('/api/admin/test-data', requireAdmin, requireRole(['SUPER_ADMIN']), async (req, res, next) => {
    if (req.body?.confirmation !== 'DELETE_ALL_SESSIONS') {
      res.status(400).json({ error: 'Confirm deletion of all sessions and submitted form data.' });
      return;
    }
    try {
      const result = await prisma.$transaction(async tx => {
        // Remove session data from the audit trail before SetNull can orphan it.
        const logs = await tx.auditLog.deleteMany({ where: { OR: [
          { sessionId: { not: null } },
          { resourceType: 'SESSION' },
          { action: 'SEED_INITIALIZED' },
        ] } });
        // Events, field values, validation results and admin decisions cascade.
        const sessions = await tx.session.deleteMany();
        const deleted = { deletedSessions: sessions.count, deletedAuditLogs: logs.count };
        await tx.auditLog.create({ data: {
          actorType: 'ADMIN', adminId: req.admin!.id, action: 'TEST_DATA_CLEARED',
          resourceType: 'SYSTEM', detailsJson: JSON.stringify(deleted), ipAddress: getClientIp(req),
        } });
        return deleted;
      });
      notifyTestDataCleared(result.deletedSessions);
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/admin/sessions', requireAdmin, async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const bucket = typeof req.query.bucket === 'string' ? req.query.bucket : 'all';
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
    const stepFilter = typeof req.query.step === 'string' ? Number(req.query.step) : null;
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(50, Math.max(5, Number(req.query.pageSize) || 10));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: Record<string, any> = {};

    if (q) {
      where.OR = [
        { id: { contains: q } },
        { maskedIdentifier: { contains: q } },
      ];
    }

    if (statusFilter) {
      where.status = statusFilter;
    } else if (bucket === 'active') {
      where.status = {
        in: [
          'CREATED',
          'STEP_1_PENDING',
          'STEP_1_APPROVED',
          'STEP_2_PENDING',
          'STEP_2_APPROVED',
          'VERIFICATION_PENDING',
          'RETRY_REQUIRED',
        ],
      };
    } else if (bucket === 'pending') {
      where.status = { in: ['STEP_1_PENDING', 'STEP_2_PENDING', 'VERIFICATION_PENDING'] };
    } else if (bucket === 'completed') {
      where.status = 'SUCCESS';
    } else if (bucket === 'rejected') {
      where.status = { in: ['REJECTED', 'CANCELLED', 'EXPIRED'] };
    }

    if (stepFilter !== null && !Number.isNaN(stepFilter)) {
      where.currentStep = stepFilter;
    }

    const [total, rows] = await Promise.all([
      prisma.session.count({ where }),
      prisma.session.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          maskedIdentifier: true,
          currentStep: true,
          totalSteps: true,
          status: true,
          correctionTargetStep: true,
          correctionReason: true,
          verificationAttempts: true,
          maxVerificationAttempts: true,
          expiresAt: true,
          completedAt: true,
          createdAt: true,
          updatedAt: true,
          validationResults: {
            orderBy: { createdAt: 'desc' },
            take: 4,
            select: {
              id: true,
              step: true,
              ruleName: true,
              passed: true,
              summary: true,
            },
          },
        },
      }),
    ]);

    res.json({
      total,
      page,
      pageSize,
      items: rows.map((row) => ({
        ...row,
        expiresAt: row.expiresAt.toISOString(),
        completedAt: row.completedAt?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })),
    });
  });

  app.get('/api/admin/sessions/:id', requireAdmin, async (req, res) => {
    const session = await prisma.session.findUnique({
      where: { id: req.params.id },
      select: {
        id: true,
        maskedIdentifier: true,
        currentStep: true,
        totalSteps: true,
        status: true,
        correctionTargetStep: true,
        correctionReason: true,
        verificationExpiresAt: true,
        verificationAttempts: true,
        maxVerificationAttempts: true,
        expiresAt: true,
        completedAt: true,
        createdAt: true,
        updatedAt: true,
        validationResults: { orderBy: { createdAt: 'asc' } },
        events: { orderBy: { createdAt: 'asc' } },
        adminActions: req.admin!.role === 'REVIEWER' ? false : {
          orderBy: { createdAt: 'desc' },
          include: {
            admin: {
              select: { id: true, name: true, email: true, role: true },
            },
          },
        },
      },
    });

    if (!session) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }

    res.json({
      session: {
        ...session,
        verificationExpiresAt: session.verificationExpiresAt?.toISOString() ?? null,
        expiresAt: session.expiresAt.toISOString(),
        completedAt: session.completedAt?.toISOString() ?? null,
        createdAt: session.createdAt.toISOString(),
        updatedAt: session.updatedAt.toISOString(),
        validationResults: session.validationResults.map((v) => ({
          ...v,
          createdAt: v.createdAt.toISOString(),
        })),
        events: session.events.map((e) => ({
          ...e,
          metadataJson: adminReviewMetadata(e.metadataJson),
          createdAt: e.createdAt.toISOString(),
        })),
        adminActions: (session.adminActions ?? []).map((a) => ({
          ...a,
          createdAt: a.createdAt.toISOString(),
        })),
      },
    });
  });

  app.post(
    '/api/admin/sessions/:id/decision',
    requireAdmin,
    requireRole(['SUPER_ADMIN']),
    rateLimitMiddleware('admin_decision', 60),
    async (req, res) => {
      const parsed = adminActionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid administrator action.',
        });
        return;
      }

      const session = await prisma.session.findUnique({ where: { id: req.params.id } });
      if (!session) {
        res.status(404).json({ error: 'Session not found.' });
        return;
      }

      let transition;
      try {
        transition = resolveAdminDecisionTransition(
          session.status as SharedSessionStatus,
          parsed.data.action,
          session.currentStep,
          session.totalSteps ?? 2
        );
      } catch (err) {
        res.status(409).json({
          error: err instanceof StateTransitionError ? err.message : 'This transition is not allowed.',
        });
        return;
      }

      const admin = req.admin!;
      const note =
        parsed.data.note?.trim() ||
        (parsed.data.action === 'REQUEST_CORRECTION'
          ? 'Please review and resubmit the non-sensitive information.'
          : null);

      const actionLabelMap = {
        APPROVE: 'Approved by the administrator.',
        REJECT: 'Session declined by the administrator.',
        REQUEST_CORRECTION: 'The administrator requested a correction.',
        CANCEL_SESSION: 'Session cancelled by the administrator.',
      } as const;

      const updated = await prisma.$transaction(async (tx) => {
        const isTerminal =
          transition.nextStatus === 'SUCCESS' ||
          transition.nextStatus === 'REJECTED' ||
          transition.nextStatus === 'CANCELLED';

        const next = await tx.session.update({
          where: { id: session.id },
          data: {
            status: transition.nextStatus,
            currentStep: transition.nextStep,
            correctionTargetStep: transition.correctionTargetStep,
            correctionReason:
              parsed.data.action === 'REQUEST_CORRECTION' || parsed.data.action === 'REJECT'
                ? note
                : null,
            completedAt: transition.nextStatus === 'SUCCESS' ? new Date() : session.completedAt,
            verificationCodeHash: isTerminal ? null : session.verificationCodeHash,
            verificationSalt: isTerminal ? null : session.verificationSalt,
          },
        });

        if (transition.nextStatus === 'SUCCESS') {
          await tx.validationResult.create({
            data: {
              sessionId: session.id,
              step: transition.nextStep,
              ruleName: 'ADMIN_CODE_APPROVAL',
              passed: true,
              summary: 'Confirmation approved by the administrator.',
            },
          });
        }

        await tx.adminAction.create({
          data: {
            sessionId: session.id,
            adminId: admin.id,
            action: parsed.data.action,
            note,
            previousStatus: session.status,
            newStatus: transition.nextStatus,
          },
        });

        await tx.sessionEvent.create({
          data: {
            sessionId: session.id,
            type: `ADMIN_${parsed.data.action}`,
            fromStatus: session.status,
            toStatus: transition.nextStatus,
            step: transition.nextStep,
            message: note
              ? `${actionLabelMap[parsed.data.action]} Note: ${note}`
              : actionLabelMap[parsed.data.action],
          },
        });

        await tx.auditLog.create({
          data: {
            actorType: 'ADMIN',
            adminId: admin.id,
            sessionId: session.id,
            action: `ADMIN_${parsed.data.action}`,
            resourceType: 'SESSION',
            resourceId: session.id,
            detailsJson: JSON.stringify({
              previousStatus: session.status,
              newStatus: transition.nextStatus,
              note,
            }),
            ipAddress: getClientIp(req),
            userAgent: req.get('user-agent')?.slice(0, 200) ?? null,
          },
        });

        return next;
      });

      broadcastSessionUpdate({
        sessionId: updated.id,
        status: updated.status as SharedSessionStatus,
        currentStep: updated.currentStep,
        totalSteps: updated.totalSteps ?? 2,
        correctionTargetStep: updated.correctionTargetStep,
        correctionReason: updated.correctionReason,
        updatedAt: updated.updatedAt.toISOString(),
        eventMessage: actionLabelMap[parsed.data.action],
      });

      broadcastAdminNotification({
        id: generateOpaqueToken().slice(0, 12),
        type: 'ADMIN_DECISION',
        sessionId: updated.id,
        maskedIdentifier: updated.maskedIdentifier,
        status: updated.status as SharedSessionStatus,
        message: `${admin.name} applied ${parsed.data.action} to ${updated.maskedIdentifier}.`,
        createdAt: new Date().toISOString(),
      });

      res.json({ session: serializeUserSession(updated) });
    }
  );

  app.get('/api/admin/audit-logs', requireAdmin, requireRole(['SUPER_ADMIN', 'AUDITOR']), async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(50, Math.max(10, Number(req.query.pageSize) || 15));

    const [totalLogs, logs, recentActions] = await Promise.all([
      prisma.auditLog.count(),
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          admin: { select: { id: true, name: true, email: true, role: true } },
        },
      }),
      prisma.adminAction.findMany({
        orderBy: { createdAt: 'desc' },
        take: 25,
        include: {
          admin: { select: { id: true, name: true, email: true, role: true } },
          session: { select: { id: true, maskedIdentifier: true } },
        },
      }),
    ]);

    res.json({
      total: totalLogs,
      page,
      pageSize,
      logs: logs.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })),
      adminActions: recentActions.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })),
    });
  });

  app.get('/api/admin/settings', requireAdmin, requireRole(['SUPER_ADMIN', 'AUDITOR']), async (_req, res) => {
    const [settings, admins] = await Promise.all([
      prisma.settings.findUnique({ where: { id: 'default' } }),
      prisma.admin.findMany({
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
        },
      }),
    ]);

    res.json({
      settings,
      admins: admins.map((a) => ({
        ...a,
        lastLoginAt: a.lastLoginAt?.toISOString() ?? null,
        createdAt: a.createdAt.toISOString(),
      })),
    });
  });

  app.put(
    '/api/admin/settings',
    requireAdmin,
    requireRole(['SUPER_ADMIN']),
    async (req, res) => {
      const parsed = settingsUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid configuration.',
        });
        return;
      }

      const updated = await prisma.settings.update({
        where: { id: 'default' },
        data: {
          ...parsed.data,
          updatedById: req.admin!.id,
        },
      });

      await prisma.auditLog.create({
        data: {
          actorType: 'ADMIN',
          adminId: req.admin!.id,
          action: 'SETTINGS_UPDATED',
          resourceType: 'SETTINGS',
          resourceId: 'default',
          detailsJson: JSON.stringify(parsed.data),
          ipAddress: getClientIp(req),
        },
      });

      res.json({ settings: updated });
    }
  );

  app.get('/api/admin/widget-config', requireAdmin, requireRole(['SUPER_ADMIN', 'AUDITOR']), async (_req, res) => {
    const settings = await prisma.settings.findUnique({ where: { id: 'default' } });
    const config = parseWidgetConfig(settings?.widgetConfigJson);
    if (settings?.updatedAt) {
      config.updatedAt = settings.updatedAt.toISOString();
    }
    res.json({ config });
  });

  app.put(
    '/api/admin/widget-config',
    requireAdmin,
    requireRole(['SUPER_ADMIN']),
    express.json({ limit: '2mb' }),
    async (req, res) => {
      const sanitized = sanitizeWidgetFormConfig(req.body);
      const updatedAt = new Date().toISOString();
      sanitized.updatedAt = updatedAt;

      await prisma.settings.upsert({
        where: { id: 'default' },
        update: {
          widgetConfigJson: JSON.stringify(sanitized),
          updatedById: req.admin!.id,
        },
        create: {
          id: 'default',
          widgetConfigJson: JSON.stringify(sanitized),
          updatedById: req.admin!.id,
        },
      });

      await prisma.auditLog.create({
        data: {
          actorType: 'ADMIN',
          adminId: req.admin!.id,
          action: 'WIDGET_CONFIG_UPDATED',
          resourceType: 'SETTINGS',
          resourceId: 'default',
          detailsJson: JSON.stringify({
            stepsCount: sanitized.steps.length,
            autoOpen: sanitized.autoOpen,
            hideClose: sanitized.hideClose,
            steps: sanitized.steps.map((s, idx) => ({
              step: idx + 1,
              fields: s.fields.map((f) => `${f.id}:${f.rule}`),
            })),
          }),
          ipAddress: getClientIp(req),
        },
      });

      notifyWidgetConfigChanged();
      res.json({ config: sanitized });
    }
  );

  app.post(
    '/api/admin/users',
    requireAdmin,
    requireRole(['SUPER_ADMIN']),
    async (req, res) => {
      const parsed = adminCreateUserSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid administrator details.',
        });
        return;
      }

      const email = parsed.data.email.toLowerCase();
      const existing = await prisma.admin.findUnique({ where: { email } });
      if (existing) {
        res.status(409).json({ error: 'An account already uses this email address.' });
        return;
      }

      const created = await prisma.admin.create({
        data: {
          name: parsed.data.name,
          email,
          passwordHash: hashPassword(parsed.data.password),
          role: parsed.data.role,
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });

      await prisma.auditLog.create({
        data: {
          actorType: 'ADMIN',
          adminId: req.admin!.id,
          action: 'ADMIN_USER_CREATED',
          resourceType: 'ADMIN',
          resourceId: created.id,
          detailsJson: JSON.stringify({ email: created.email, role: created.role }),
          ipAddress: getClientIp(req),
        },
      });

      res.status(201).json({
        admin: { ...created, createdAt: created.createdAt.toISOString() },
      });
    }
  );

  app.get('/api/sse/admin', requireAdmin, (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(
      `event: admin_connected\ndata: ${JSON.stringify({
        adminId: req.admin!.id,
        connectedAt: new Date().toISOString(),
      })}\n\n`
    );

    const unsubscribe = subscribeAdminStream(res);
    req.on('close', unsubscribe);
  });

  // Global API error boundary
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled API error:', err);
    res.status(500).json({
      error: 'An internal error occurred. Please try again.',
    });
  });

  return app;
}
