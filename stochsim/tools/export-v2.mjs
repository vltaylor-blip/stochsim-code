// Regenerates reference/v2.ant (the Antimony text that Tellurium simulates).
import { writeFileSync } from 'node:fs';
import { parseModel } from '../src/parser.js';
import { toAntimony } from '../src/antimony.js';
import { examples } from '../src/examples.js';
writeFileSync(new URL('../reference/v2.ant', import.meta.url), toAntimony(parseModel(examples.v2)));
