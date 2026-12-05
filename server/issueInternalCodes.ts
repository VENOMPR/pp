import 'dotenv/config';
import { issueInternalCodes } from './internalCodes';

console.log(JSON.stringify(await issueInternalCodes(), null, 2));
