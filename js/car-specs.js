// Junta as fichas dos carros. Cada ficha é um objeto em metros reais; veja js/specs-a.js para o modelo comentado.
import { A } from './specs-a.js';
import { B } from './specs-b.js';
import { C } from './specs-c.js';
import { D } from './specs-d.js';
import { E } from './specs-e.js';
import { LUZ } from './specs-luz.js';
export const SPECS = { ...A, ...B, ...C, ...D, ...E };
for (const k in LUZ) Object.assign(SPECS[k], LUZ[k]);
