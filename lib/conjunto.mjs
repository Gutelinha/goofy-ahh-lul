// Conjunto de itens na loja do jogo. O cliente so aceita a lista inteira de volta, entao aqui a prioridade e nunca perder os do jogador:
// le na hora, guarda uma copia, troca so o nosso, confere e desfaz se algo mudou.
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { pedir, PREFIXO, EM_JOGO } from './lcu.mjs';

const PASTA = path.join(import.meta.dirname, '..', 'dados', 'conjuntos'), COPIAS = 5;
export const MARCA = '600f7a44-1501-4c0a-8d1c-'; // comeco do uid dos conjuntos criados aqui
const objeto = x => !!x && typeof x === 'object' && !Array.isArray(x);
// So e nosso com as duas marcas: um conjunto do jogador chamado "Dicas: ..." nao entra.
export const nosso = s => objeto(s) && typeof s.uid === 'string' && s.uid.startsWith(MARCA) && typeof s.title === 'string' && s.title.startsWith(PREFIXO);

const curto = (t, n = 60) => { const s = t[0].toUpperCase() + t.slice(1); return s.length <= n ? s : s.slice(0, n - 1).replace(/[\s,]+\S*$/, '') + '…'; };
// Plano calculado pelo servidor -> blocos da loja, cada um com o porque no titulo. valido: o item existe no mapa neste patch.
// A primeira secao segue a ordem de compra, peca por peca; receitas: item -> componentes diretos.
export function montar(x, campeao, valido, { rival = null, receitas = {} } = {}) {
  const blocks = [];
  const secao = (titulo, items) => { if (items.length) blocks.push({ type: curto(titulo), hideIfSummonerSpell: '', showIfSummonerSpell: '', items }); };
  const bloco = (titulo, ids) => {
    const n = new Map(); for (const i of ids) if (valido(i)) n.set(i, (n.get(i) ?? 0) + 1); // duas pocoes viram uma, com quantidade 2
    secao(titulo, [...n].map(([id, count]) => ({ id: String(id), count })));
  };
  const build = x.partida.map(p => p.id), bota = x.botasOpcoes.find(b => b.recomendada), contra = rival ? `contra ${rival.nome}` : 'para esta comp';
  if (x.itensSup.length) bloco('Melhoria do item de suporte', [...new Set(x.itensSup.flatMap(l => l.ids))]); else if (x.iniciais[0]) bloco('Começo', x.iniciais[0].ids);
  // Aqui a repeticao fica: a mesma peca pode entrar em dois itens.
  const pecas = id => id ? [...(receitas[id] ?? []), id] : [];
  secao('Ordem de compra, peça por peça', [...pecas(build[0]), ...pecas(bota?.id), ...pecas(build[1])].filter(valido).map(id => ({ id: String(id), count: 1 })));
  bloco(`Build completa ${contra}`, [...new Set([build[0], bota?.id, ...build.slice(1)])].filter(Boolean));
  // Itens com o mesmo motivo ficam na mesma secao; os que ficaram fora da build aparecem depois, ate tres motivos.
  const porMotivo = l => { const m = new Map(); for (const p of l) if (p.motivos?.length) m.set(p.motivos[0], [...(m.get(p.motivos[0]) ?? []), p.id]); return [...m]; };
  const trocas = x.situacionais ?? [], tambem = porMotivo(trocas).slice(0, 3), ditos = new Set(tambem.flatMap(([, ids]) => ids));
  for (const [m, ids] of porMotivo(x.partida)) bloco('Contra esta comp: ' + m, ids);
  for (const [m, ids] of tambem) bloco('Também ajuda: ' + m, ids);
  for (const b of x.botasOpcoes) if (!b.recomendada) { if (!x.cenarios.some(c => c.compra === b.id)) bloco(`Outra bota: ${b.curto ?? 'também usada'}`, [b.id]); } else if (b.motivo) bloco(`Bota recomendada: ${b.motivo}`, [b.id]);
  for (const c of x.cenarios) if (c.compra && !ditos.has(c.compra)) bloco('Se ' + c.se, [c.compra]);
  bloco('Opções para trocar', trocas.filter(s => !ditos.has(s.id)).map(s => s.id));
  if (!blocks.length) throw new Error('Sem amostra suficiente de itens para criar o conjunto.');
  return { title: PREFIXO + campeao.nome + (rival ? ` contra ${rival.nome}` : ''), associatedChampions: [campeao.id], associatedMaps: [11], blocks };
}

// Copia da resposta original em dados/conjuntos; ficam as cinco ultimas.
export async function guardarCopia(original, pasta = PASTA) {
  await fs.mkdir(pasta, { recursive: true });
  const nome = `conjuntos-${new Date().toISOString().replace(/[:.]/g, '-')}-${randomBytes(2).toString('hex')}.json`;
  await fs.writeFile(path.join(pasta, nome), JSON.stringify(original, null, 1));
  const l = (await fs.readdir(pasta)).filter(f => /^conjuntos-.*\.json$/.test(f)).sort();
  for (const f of l.slice(0, -COPIAS)) await fs.rm(path.join(pasta, f), { force: true });
  return nome;
}

// Numero grande demais para o JavaScript voltaria diferente do que veio.
const seguro = v => typeof v === 'number' ? !Number.isInteger(v) || Number.isSafeInteger(v) : v && typeof v === 'object' ? Object.values(v).every(seguro) : true;
const lista = r => objeto(r) && Array.isArray(r.itemSets) && r.itemSets.every(objeto) && seguro(r) ? r.itemSets : null;
const ESTRANHO = 'O cliente respondeu num formato que não conheço. Não gravei nada.';

let fila = Promise.resolve();
export const gravar = (conjunto, req = pedir, guardar = guardarCopia) => { const p = fila.then(() => gravarAgora(conjunto, req, guardar)); fila = p.catch(() => { }); return p; };
async function gravarAgora(conjunto, req, guardar) {
  if (EM_JOGO.includes(await req('/lol-gameflow/v1/gameflow-phase'))) throw new Error('A partida já começou. Crie o conjunto antes da próxima.');
  const id = (await req('/lol-summoner/v1/current-summoner'))?.summonerId;
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error(ESTRANHO);
  const rota = `/lol-item-sets/v1/item-sets/${id}/sets`, limpo = e => String(e.message).replaceAll(String(id), '…');
  let original; try { original = await req(rota); } catch (e) { throw new Error(`Não consegui ler seus conjuntos (${limpo(e)}). Não gravei nada.`); }
  const antes = lista(original); if (!antes) throw new Error(ESTRANHO);

  const onde = antes.findIndex(nosso), velho = antes[onde];
  let uid = velho?.uid; while (!uid) { const u = MARCA + randomBytes(6).toString('hex'); if (!antes.some(s => s.uid === u)) uid = u; }
  const novo = { map: 'any', mode: 'any', type: 'custom', startedFrom: 'blank', sortrank: 0, preferredItemSlots: [], ...velho, ...conjunto, uid };
  const depois = velho ? antes.with(onde, novo) : [...antes, novo], outros = l => l.filter(s => s.uid !== uid);
  let copia; try { copia = await guardar(original); } catch { throw new Error('Não consegui guardar uma cópia dos seus conjuntos. Não gravei nada.'); }

  let motivo = null;
  try { await req(rota, 'PUT', { ...original, itemSets: depois }); } catch (e) { motivo = limpo(e); }
  const reler = async () => lista(await req(rota).catch(() => null));
  let agora = await reler();
  if (!motivo && agora && isDeepStrictEqual(outros(agora), outros(antes)) && agora.some(s => s.uid === uid && s.title === conjunto.title)) return { acao: velho ? 'atualizado' : 'criado', titulo: conjunto.title };
  // Algo saiu diferente do pedido: volta ao que era e confere de novo.
  if (!agora || !isDeepStrictEqual(agora, antes)) { await req(rota, 'PUT', original).catch(() => { }); agora = await reler(); }
  if (agora && isDeepStrictEqual(agora, antes)) throw new Error(`O cliente não aceitou o conjunto${motivo ? ` (${motivo})` : ''}. Seus conjuntos continuam como estavam.`);
  throw new Error(`Não consegui confirmar seus conjuntos${motivo ? ` (${motivo})` : ''}. Confira no cliente; a cópia de antes está em dados/conjuntos/${copia}.`);
}
