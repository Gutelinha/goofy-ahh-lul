// Rota principal, trio de campeoes por rota, tecla do Flash e quando abrir a tela, em dados/preferencias.json.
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
// flash: a tecla que a pessoa escolheu nos ajustes; flashVisto: a ultima em que ela apareceu na selecao.
const TECLAS = ['D', 'F'];
const extras = g => ({ ...(TECLAS.includes(g?.flash) && { flash: g.flash }), ...(TECLAS.includes(g?.flashVisto) && { flashVisto: g.flashVisto }), ...(g?.abrirNaPartida === false && { abrirNaPartida: false }) });
// A primeira versao guardava so o trio de suporte.
export const migrar = g => ({ ...(Array.isArray(g?.trio) ? { principal: 'support', rotas: { support: { trio: g.trio, usar: !!g.usar } } } : { principal: POSICOES.includes(g?.principal) ? g.principal : null, rotas: g?.rotas ?? {} }), ...extras(g) });

async function abrir() {
  try { return migrar(JSON.parse(await fs.readFile(ARQUIVO, 'utf8'))); } catch { return migrar(null); }
}
export const principal = async () => (await abrir()).principal;
export const abrirNaPartida = async () => (await abrir()).abrirNaPartida !== false;
export const teclaFlash = async () => { const g = await abrir(); return g.flash ?? g.flashVisto ?? null; };
// Chamada a cada leitura da selecao: so grava quando a tecla muda.
export async function verFlash(tecla) { if (tecla && (await abrir()).flashVisto !== tecla) await gravar(g => { g.flashVisto = tecla; }); }
export async function ler(posicoes, maestria, padrao) {
  const g = await abrir();
  return { principal: g.principal ?? padrao ?? 'support', escolhida: !!g.principal, flash: g.flash ?? null, flashVisto: g.flashVisto ?? null, abrirNaPartida: g.abrirNaPartida !== false,
    rotas: Object.fromEntries(POSICOES.map(p => [p, valido(g.rotas[p], posicoes[p]) ? { trio: g.rotas[p].trio, usar: !!g.rotas[p].usar } : sugerir(posicoes[p], maestria)])) };
}
let fila = Promise.resolve();
function gravar(mudar) {
  const passo = fila.then(async () => {
    const g = await abrir(); mudar(g);
    await fs.mkdir(path.dirname(ARQUIVO), { recursive: true });
    await fs.writeFile(ARQUIVO + '.tmp', JSON.stringify(g)); await fs.rename(ARQUIVO + '.tmp', ARQUIVO);
    return { ok: true };
  });
  fila = passo.catch(() => { });
  return passo;
}
export function salvar(c, posicoes) {
  if (c.principal !== undefined && !POSICOES.includes(c.principal)) throw Object.assign(new Error('Rota inválida.'), { status: 400 });
  if (c.trio !== undefined && (!POSICOES.includes(c.rota) || !valido(c, posicoes[c.rota]))) throw Object.assign(new Error('Escolha três campeões diferentes dessa rota.'), { status: 400 });
  if (c.flash !== undefined && c.flash !== null && !TECLAS.includes(c.flash)) throw Object.assign(new Error('Escolha D ou F.'), { status: 400 });
  return gravar(g => {
    if (c.principal) g.principal = c.principal;
    if (c.trio) g.rotas[c.rota] = { trio: c.trio, usar: !!c.usar };
    if (c.flash !== undefined) { if (c.flash) g.flash = c.flash; else delete g.flash; }
    if (typeof c.abrirNaPartida === 'boolean') g.abrirNaPartida = c.abrirNaPartida;
  });
}
