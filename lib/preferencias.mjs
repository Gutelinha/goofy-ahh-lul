// Rota principal e trio de campeoes por rota, em dados/preferencias.json.
import fs from 'node:fs/promises';
import path from 'node:path';
import { POSICOES } from './motor.mjs';

const ARQUIVO = path.join(import.meta.dirname, '..', 'dados', 'preferencias.json');
export const valido = (p, daRota) => Array.isArray(p?.trio) && p.trio.length === 3 && new Set(p.trio).size === 3 && p.trio.every(i => Number.isInteger(i) && daRota[i]);

// Sem escolha salva: os tres da rota com mais maestria (ou os mais jogados), com o modo desligado.
export function sugerir(daRota, maestria = {}) {
  const l = Object.keys(daRota).map(Number).filter(i => daRota[i].role_rate >= 0.5);
  return { trio: l.sort((a, b) => (maestria[b] ?? 0) - (maestria[a] ?? 0) || daRota[b].play - daRota[a].play).slice(0, 3), usar: false };
}
// A primeira versao guardava so o trio de suporte.
export const migrar = g => Array.isArray(g?.trio) ? { principal: 'support', rotas: { support: { trio: g.trio, usar: !!g.usar } } } : { principal: POSICOES.includes(g?.principal) ? g.principal : null, rotas: g?.rotas ?? {} };

async function abrir() {
  try { return migrar(JSON.parse(await fs.readFile(ARQUIVO, 'utf8'))); } catch { return migrar(null); }
}
export const principal = async () => (await abrir()).principal;
export async function ler(posicoes, maestria, padrao) {
  const g = await abrir();
  return { principal: g.principal ?? padrao ?? 'support', escolhida: !!g.principal,
    rotas: Object.fromEntries(POSICOES.map(p => [p, valido(g.rotas[p], posicoes[p]) ? { trio: g.rotas[p].trio, usar: !!g.rotas[p].usar } : sugerir(posicoes[p], maestria)])) };
}
let fila = Promise.resolve();
export function salvar(c, posicoes) {
  if (c.principal !== undefined && !POSICOES.includes(c.principal)) throw Object.assign(new Error('Rota inválida.'), { status: 400 });
  if (c.trio !== undefined && (!POSICOES.includes(c.rota) || !valido(c, posicoes[c.rota]))) throw Object.assign(new Error('Escolha três campeões diferentes dessa rota.'), { status: 400 });
  const passo = fila.then(async () => {
    const g = await abrir();
    if (c.principal) g.principal = c.principal;
    if (c.trio) g.rotas[c.rota] = { trio: c.trio, usar: !!c.usar };
    await fs.mkdir(path.dirname(ARQUIVO), { recursive: true });
    await fs.writeFile(ARQUIVO + '.tmp', JSON.stringify(g)); await fs.rename(ARQUIVO + '.tmp', ARQUIVO);
    return { ok: true };
  });
  fila = passo.catch(() => { });
  return passo;
}
