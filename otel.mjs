// Loaded before the app via --import (see the "start" script). Reads OTEL_* variables set by Railway.
import '@opentelemetry/auto-instrumentations-node/register';
import { registerInstrumentations } from '@opentelemetry/instrumentation';
import { PrismaInstrumentation } from '@prisma/instrumentation';

registerInstrumentations({ instrumentations: [new PrismaInstrumentation()] });
