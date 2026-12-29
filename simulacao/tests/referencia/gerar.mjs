// Grava a referência a partir do código atual:  node gerar.mjs
// Só rode de novo quando uma mudança de comportamento tiver sido decidida e explicada.
import { writeFileSync } from 'node:fs';
import { SEMENTES, automatico, comIA } from './cenarios.mjs';

const ref = { gerado_com: { node: process.version, plataforma: process.platform, arquitetura: process.arch }, automatico: {}, hibrido: {}, ia_mensal: {} };
for (const s of SEMENTES) {
  ref.automatico[s] = await automatico(s, 500, (a) => console.log('semente', s, 'ano', a));
  ref.hibrido[s] = await comIA(s, true, 240);
  ref.ia_mensal[s] = await comIA(s, false, 120);
  writeFileSync(new URL('esperado.json', import.meta.url), JSON.stringify(ref, null, 2) + '\n');
}
