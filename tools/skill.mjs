import { writeFile } from 'node:fs/promises';
import { buildValidator, VALIDATOR } from './buildSkill.mjs';

await writeFile(VALIDATOR, await buildValidator());
