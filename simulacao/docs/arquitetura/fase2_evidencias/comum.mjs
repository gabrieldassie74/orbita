import { readFileSync } from 'node:fs'; import vm from 'node:vm'; import { createHash } from 'node:crypto';
export const F = '/tmp/claude-0/s/814665144851/scratchpad/f2';
export const C = ['7409acd','2902eb9','422e4fe','ea3d663','495d8df','f768ad8','cc48d5d','1700896','863e40c','94898d9','0466d9a','de6e150','59a9585'];
export const dirDe = (n) => (n === 0 ? F + '/../aud/pub' : `${F}/ac/${String(n).padStart(2, '0')}_${C[n - 1]}/simulacao`);
export const carregar = (b) => { const c = vm.createContext({ console }); c.window = c; for (const [, f] of readFileSync(`${b}/index.html`, 'utf8').matchAll(/src="([^"]+)"/g)) if (!/^tela\/|mapa\.js/.test(f)) vm.runInContext(readFileSync(`${b}/${f}`, 'utf8'), c, { filename: `${b}/${f}` }); return c; };
export const sha = (x) => createHash('sha256').update(x).digest('hex').slice(0, 12);
export const op = { rodadas: 1, teto: 1e9 };
export const IDS = ['BRA', 'USA', 'CHN', 'RUS', 'DEU'];
