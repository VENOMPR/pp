import { createHash, randomBytes, randomInt } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ticketInput, confirmationInput } from '../src/lib/internalCodes';

const directory = path.resolve(process.env.VERIFLOW_CODE_DIRECTORY || 'prisma/internal-codes');
const digest = (text: string) => createHash('sha256').update(text).digest('hex');
export async function lookupTicket(proof: unknown): Promise<string | null> {
  if (typeof proof !== 'string' || !/^[a-f0-9]{64}$/.test(proof)) return null;
  try {
    return await readFile(path.join(directory, proof), 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export async function issueInternalCodes() {
  const date = new Date();
  const fields = {
    internal_id: '0000' + randomInt(1e12).toString().padStart(12, '0'),
    batch_code: randomInt(10000).toString().padStart(4, '0'),
    issue_year: String(date.getUTCFullYear()),
    issue_month: String(date.getUTCMonth() + 1).padStart(2, '0'),
  };
  const confirmation = 'VF-' + randomBytes(8).toString('hex').toUpperCase();
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await writeFile(path.join(directory, digest(ticketInput(fields))), digest(confirmationInput(confirmation)), { flag: 'wx', mode: 0o600 });
  return { ...fields, confirmation };
}
