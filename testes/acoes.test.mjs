// As tres acoes no cliente do LoL (feiticos, conjunto de itens e aceite), contra um cliente falso.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arrumar, teclaDoFlash, mesmoPar } from '../lib/teclas.mjs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { montar, gravar, nosso, guardarCopia, MARCA } from '../lib/conjunto.mjs';
import { aceite, aceitarPartida, usarFeiticos, resumirSessao } from '../lib/lcu.mjs';
import { vigiarSelecao } from '../lib/janela.mjs';
import { migrar } from '../lib/preferencias.mjs';
import { emIngles } from '../lib/dicas.mjs';

const EXAUSTAO = 3, FLASH = 4, FANTASMA = 6, SMITE = 11, INCENDIAR = 14;

test('teclas: com Flash na seleção, ele fica onde está e só o outro troca', () => {
  assert.deepEqual(arrumar([FLASH, EXAUSTAO], [FLASH, INCENDIAR], 'F'), [FLASH, EXAUSTAO]); // vale mais que a preferencia
  assert.deepEqual(arrumar([FLASH, EXAUSTAO], [INCENDIAR, FLASH], 'D'), [EXAUSTAO, FLASH]);
  assert.deepEqual(arrumar([EXAUSTAO, FLASH], [FLASH, EXAUSTAO]), [FLASH, EXAUSTAO]); // o mesmo par nao muda de tecla
});
test('teclas: sem Flash agora, vale a tecla conhecida; sem ela, pergunta', () => {
  assert.deepEqual(arrumar([FLASH, SMITE], [SMITE, FANTASMA], 'F'), [SMITE, FLASH]);
  assert.deepEqual(arrumar([SMITE, FLASH], null, 'D'), [FLASH, SMITE]);
  assert.equal(arrumar([FLASH, SMITE], [SMITE, FANTASMA], null), null);
  assert.equal(arrumar([FLASH, SMITE], null, 'X'), null);
});
test('teclas: par sem Flash mantém o feitiço comum na tecla dele', () => {
  assert.deepEqual(arrumar([FANTASMA, EXAUSTAO], [FLASH, EXAUSTAO], 'D'), [FANTASMA, EXAUSTAO]);
  assert.deepEqual(arrumar([FANTASMA, EXAUSTAO], [EXAUSTAO, FLASH], 'D'), [EXAUSTAO, FANTASMA]);
  assert.equal(arrumar([FANTASMA, EXAUSTAO], [FLASH, SMITE], 'D'), null);
  assert.equal(teclaDoFlash([SMITE, FLASH]), 'F'); assert.equal(teclaDoFlash([SMITE, FANTASMA]), null); assert.equal(teclaDoFlash(null), null);
  assert.equal(mesmoPar([1, 2], [2, 1]), true); assert.equal(mesmoPar([1, 2], null), false);
});

test('sessão: só os feitiços do próprio jogador saem', () => {
  const s = resumirSessao({ localPlayerCellId: 1, myTeam: [{ cellId: 0, championId: 1, spell1Id: 7, spell2Id: 12 }, { cellId: 1, championId: 2, spell1Id: 14, spell2Id: 4 }], theirTeam: [{ cellId: 5, championId: 3, spell1Id: 21, spell2Id: 1 }], actions: [] });
  assert.deepEqual(s.feiticos, [14, 4]);
  assert.ok(!/spell/i.test(JSON.stringify(s)) && !JSON.stringify([s.aliados, s.inimigos]).includes('21'));
  assert.equal(resumirSessao({ localPlayerCellId: 1, myTeam: [{ cellId: 1, spell1Id: 18446744073709551615 }], actions: [] }).feiticos, null);
});

// Cliente falso com fase, feiticos e registro das escritas.
function clienteDeSelecao({ fase = 'ChampSelect', par = [INCENDIAR, FLASH], pos = 'utility', ignora = false, nega = false } = {}) {
  const escritas = [];
  const req = async (rota, metodo = 'GET', corpo) => {
    if (metodo !== 'GET') { escritas.push([metodo, rota, corpo]); if (nega) throw new Error('não'); if (!ignora) par = [corpo.spell1Id, corpo.spell2Id]; return null; }
    if (rota.endsWith('gameflow-phase')) return fase;
    return { localPlayerCellId: 0, myTeam: [{ cellId: 0, championId: 412, assignedPosition: pos, spell1Id: par[0], spell2Id: par[1] }], actions: [] };
  };
  return { req, escritas };
}
test('feitiços: um PATCH só com as duas teclas, e confere depois', async () => {
  const c = clienteDeSelecao(), r = await usarFeiticos(atual => arrumar([EXAUSTAO, FLASH], atual, null), c.req, 0);
  assert.deepEqual(r.feiticos, [EXAUSTAO, FLASH]);
  assert.deepEqual(c.escritas, [['PATCH', '/lol-champ-select/v1/session/my-selection', { spell1Id: EXAUSTAO, spell2Id: FLASH }]]);
});
test('feitiços: nada é escrito fora da seleção, já aplicado ou recusado pela regra', async () => {
  const fora = clienteDeSelecao({ fase: 'InProgress' }), igual = clienteDeSelecao(), barrado = clienteDeSelecao({ pos: 'jungle', par: [SMITE, FLASH] });
  await assert.rejects(usarFeiticos(() => [1, 2], fora.req, 0), /seleção/);
  assert.equal((await usarFeiticos(a => a, igual.req, 0)).ja, true);
  await assert.rejects(usarFeiticos((a, pos) => { assert.equal(pos, 'jungle'); throw new Error('Golpear'); }, barrado.req, 0), /Golpear/);
  for (const c of [fora, igual, barrado]) assert.equal(c.escritas.length, 0);
});
test('feitiços: cliente que nega ou não confirma vira mensagem', async () => {
  await assert.rejects(usarFeiticos(() => [EXAUSTAO, FLASH], clienteDeSelecao({ nega: true }).req, 0), /não aceitou/);
  await assert.rejects(usarFeiticos(() => [EXAUSTAO, FLASH], clienteDeSelecao({ ignora: true }).req, 0), /não confirmou/);
});

const CAMPEAO = { id: 412, nome: 'Thresh' };
const PLANO = {
  itensSup: [], iniciais: [{ ids: [1056, 2003, 2003] }], partida: [{ id: 10, motivos: [] }, { id: 11, motivos: ['a cura deles é forte'] }, { id: 12, motivos: [] }, { id: 12, motivos: [] }, { id: 99, motivos: [] }],
  botasOpcoes: [{ id: 3111, recomendada: true, motivo: 'muito controle' }, { id: 3047, curto: 'se o dano físico pesar' }], cenarios: [{ se: 'Ahri sair na frente', compra: 11 }, { se: 'nada', champ: 1 }],
};
test('conjunto: blocos com o porquê, sem repetido e só com itens do mapa', () => {
  const c = montar(PLANO, CAMPEAO, i => i !== 99);
  assert.equal(c.title, 'Dicas: Thresh'); assert.deepEqual(c.associatedChampions, [412]); assert.deepEqual(c.associatedMaps, [11]);
  assert.deepEqual(c.blocks[0].items, [{ id: '1056', count: 1 }, { id: '2003', count: 2 }]);
  assert.deepEqual(c.blocks.map(b => b.type), ['Começo', 'Ordem de compra, peça por peça', 'Build completa para esta comp', 'Contra esta comp: a cura deles é forte', 'Bota recomendada: muito controle', 'Outra bota: se o dano físico pesar', 'Se Ahri sair na frente']);
  for (const b of c.blocks) assert.equal(new Set(b.items.map(i => i.id)).size, b.items.length);
  assert.ok(!JSON.stringify(c).includes('99'));
  assert.throws(() => montar({ ...PLANO, iniciais: [], partida: [], botasOpcoes: [], cenarios: [] }, CAMPEAO, () => true), /amostra/);
});

test('conjunto: ordem de compra com as peças, build completa e título com o rival', () => {
  const c = montar({ ...PLANO, situacionais: [{ id: 20 }, { id: 99 }] }, CAMPEAO, i => i !== 99, { rival: { nome: 'Karthus' }, receitas: { 10: [1, 2], 3111: [1001, 2], 11: [2, 3] } }), ids = t => c.blocks.find(b => b.type.startsWith(t)).items.map(i => Number(i.id));
  assert.equal(c.title, 'Dicas: Thresh contra Karthus');
  assert.deepEqual(ids('Ordem de compra'), [1, 2, 10, 1001, 2, 3111, 2, 3, 11]);
  assert.deepEqual(ids('Build completa contra Karthus'), [10, 3111, 11, 12]); assert.deepEqual(ids('Opções para trocar'), [20]);
});

const NOVO = { title: 'Dicas: Thresh', associatedChampions: [412], associatedMaps: [11], blocks: [] };
const MEUS = () => ({ accountId: 5, timestamp: 9, campoNovo: { a: [1, null] }, itemSets: [
  { uid: 'a', title: 'Meu AP', blocks: [{ type: 'x', items: [{ id: '1', count: 1 }] }], futuro: { b: true } },
  { uid: 'b', title: 'Dicas: Thresh', blocks: [], sortrank: 3 }, // do jogador: titulo igual, sem a nossa marca
  { title: 'sem uid' }] });
// falha: (n) => o que fazer no PUT numero n: 'nega', 'corrompe', 'cai' (grava e perde a resposta) ou nada.
function clienteDeItens(inicial, { falha = () => null, fase = 'ChampSelect', id = 123456 } = {}) {
  const c = { banco: structuredClone(inicial), puts: [], copias: [], ordem: [] };
  c.guardar = async o => { c.copias.push(structuredClone(o)); c.ordem.push('copia'); return 'copia.json'; };
  c.req = async (rota, metodo = 'GET', corpo) => {
    if (rota.endsWith('gameflow-phase')) return fase;
    if (rota.endsWith('current-summoner')) return { summonerId: id };
    assert.equal(rota, `/lol-item-sets/v1/item-sets/${id}/sets`);
    if (metodo === 'GET') return structuredClone(c.banco);
    c.puts.push(structuredClone(corpo)); c.ordem.push('put');
    const f = falha(c.puts.length);
    if (f === 'nega') throw new Error('falhou em ' + rota);
    c.banco = structuredClone(corpo); if (f === 'corrompe') c.banco.itemSets.shift(); if (f === 'cai') throw new Error('cliente nao respondeu');
    return null;
  };
  return c;
}
test('conjunto: acrescenta o nosso e não toca nos do jogador', async () => {
  const c = clienteDeItens(MEUS()), r = await gravar(NOVO, c.req, c.guardar);
  assert.deepEqual(r, { acao: 'criado', titulo: 'Dicas: Thresh' });
  const { itemSets, ...resto } = c.banco, { itemSets: antes, ...restoAntes } = MEUS();
  assert.deepEqual(resto, restoAntes); assert.deepEqual(itemSets.slice(0, 3), antes);
  assert.equal(itemSets.length, 4); assert.ok(nosso(itemSets[3])); assert.match(itemSets[3].uid, /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/);
  assert.deepEqual(c.ordem, ['copia', 'put']); assert.deepEqual(c.copias[0], MEUS());
});
test('conjunto: o segundo clique troca o nosso no mesmo lugar', async () => {
  const c = clienteDeItens(MEUS()); await gravar(NOVO, c.req, c.guardar);
  c.banco.itemSets.push({ uid: 'z', title: 'Depois' }); const antes = structuredClone(c.banco.itemSets);
  assert.equal((await gravar({ ...NOVO, title: 'Dicas: Lux', associatedChampions: [99] }, c.req, c.guardar)).acao, 'atualizado');
  assert.equal(c.banco.itemSets.length, 5); assert.equal(c.banco.itemSets[3].title, 'Dicas: Lux'); assert.equal(c.banco.itemSets[3].uid, antes[3].uid);
  assert.deepEqual(c.banco.itemSets.filter((_, i) => i !== 3), antes.filter((_, i) => i !== 3));
});
test('conjunto: uid com a nossa marca mas outro título é do jogador', () => {
  assert.equal(nosso({ uid: MARCA + 'x', title: 'Renomeei' }), false); assert.equal(nosso({ uid: 'x', title: 'Dicas: a' }), false); assert.equal(nosso(null), false);
});
test('conjunto: formato inesperado aborta sem gravar', async () => {
  for (const x of [null, [], {}, { itemSets: null }, { itemSets: {} }, { itemSets: ['a'] }, { itemSets: [null] }, { itemSets: [{ uid: 'a', n: 2 ** 60 }] }]) {
    const c = clienteDeItens(x); await assert.rejects(gravar(NOVO, c.req, c.guardar), /Não gravei nada/); assert.equal(c.puts.length, 0); assert.deepEqual(c.banco, x);
  }
  const semId = clienteDeItens(MEUS(), { id: null }); await assert.rejects(gravar(NOVO, semId.req, semId.guardar), /Não gravei nada/); assert.equal(semId.puts.length, 0);
});
test('conjunto: sem cópia de segurança ou com partida em andamento, não grava', async () => {
  const c = clienteDeItens(MEUS()); await assert.rejects(gravar(NOVO, c.req, async () => { throw new Error('disco'); }), /cópia/); assert.equal(c.puts.length, 0);
  const j = clienteDeItens(MEUS(), { fase: 'InProgress' }); await assert.rejects(gravar(NOVO, j.req, j.guardar), /já começou/); assert.equal(j.puts.length, 0);
});
test('conjunto: PUT negado deixa tudo igual e não mostra o id do jogador', async () => {
  const c = clienteDeItens(MEUS(), { falha: () => 'nega' });
  await assert.rejects(gravar(NOVO, c.req, c.guardar), e => /continuam como estavam/.test(e.message) && !e.message.includes('123456'));
  assert.deepEqual(c.banco, MEUS()); assert.equal(c.puts.length, 1);
});
test('conjunto: se outro conjunto mudar ou a resposta se perder, o original volta', async () => {
  for (const f of ['corrompe', 'cai']) {
    const c = clienteDeItens(MEUS(), { falha: n => n === 1 ? f : null });
    await assert.rejects(gravar(NOVO, c.req, c.guardar), /continuam como estavam/); assert.deepEqual(c.banco, MEUS()); assert.equal(c.puts.length, 2);
  }
  const c = clienteDeItens(MEUS(), { falha: () => 'corrompe' }); await assert.rejects(gravar(NOVO, c.req, c.guardar), /dados\/conjuntos\/copia\.json/);
});
test('conjunto: ficam as cinco últimas cópias', async () => {
  const pasta = await fs.mkdtemp(path.join(os.tmpdir(), 'conjuntos-'));
  try {
    const nomes = []; for (let i = 0; i < 7; i++) { nomes.push(await guardarCopia({ itemSets: [i] }, pasta)); await new Promise(ok => setTimeout(ok, 3)); }
    assert.deepEqual((await fs.readdir(pasta)).sort(), nomes.slice(-5)); assert.deepEqual(JSON.parse(await fs.readFile(path.join(pasta, nomes[6]), 'utf8')), { itemSets: [6] });
  } finally { await fs.rm(pasta, { recursive: true }); }
});
test('conjunto: dois cliques seguidos não se atropelam', async () => {
  const c = clienteDeItens(MEUS()); await Promise.all([gravar(NOVO, c.req, c.guardar), gravar(NOVO, c.req, c.guardar)]);
  assert.equal(c.banco.itemSets.filter(nosso).length, 1); assert.equal(c.banco.itemSets.length, 4);
});

const clienteDeAceite = (r, fase = 'ReadyCheck') => { const c = { posts: 0 }; c.req = async (rota, m = 'GET') => { if (m === 'POST') { assert.equal(rota, '/lol-matchmaking/v1/ready-check/accept'); c.posts++; return null; } return rota.endsWith('gameflow-phase') ? fase : r; }; return c; };
test('aceite: aceita uma vez e só quando ainda dá', async () => {
  const c = clienteDeAceite({ state: 'InProgress', playerResponse: 'None', declinerIds: [77] });
  assert.equal(await aceite(c.req), 'esperando'); assert.equal(c.posts, 0); // ler nunca aceita
  assert.deepEqual(await aceitarPartida(c.req), { aceite: 'aceita' }); assert.equal(c.posts, 1);
  const ja = clienteDeAceite({ state: 'InProgress', playerResponse: 'Accepted' }); assert.deepEqual(await aceitarPartida(ja.req), { aceite: 'aceita' }); assert.equal(ja.posts, 0);
  for (const [r, fase, msg] of [[{ state: 'InProgress', playerResponse: 'Declined' }, , /recusou/], [{ state: 'StrangerNotReady', playerResponse: 'None' }, , /acabou/], [{}, , /formato/], [null, , /formato/], [{ state: 'InProgress', playerResponse: 'None' }, 'Lobby', /não está mais/]]) {
    const x = clienteDeAceite(r, fase); await assert.rejects(aceitarPartida(x.req), msg); assert.equal(x.posts, 0);
  }
});

test('janela: abre na partida encontrada e na seleção, uma vez por fase', async () => {
  const rodar = async (fases, { mapa = 11, quer = true, abrir = () => true } = {}) => {
    let i = 0, n = 0, t; const escritas = [];
    await new Promise(fim => {
      t = vigiarSelecao(() => { n++; return abrir(n); }, async () => quer, 1, async (rota, m = 'GET') => {
        if (m !== 'GET') escritas.push(rota);
        if (rota.endsWith('gameflow-phase')) { if (i >= fases.length) { fim(); return 'None'; } return fases[i++]; }
        return rota.includes('champ-select') ? { localPlayerCellId: 0, myTeam: [{ cellId: 0 }] } : { map: { id: mapa } };
      });
    });
    clearInterval(t); assert.equal(escritas.length, 0); return n;
  };
  const R = 'ReadyCheck', C = 'ChampSelect';
  assert.equal(await rodar(['None', R, R, R]), 1);
  assert.equal(await rodar([R, R, C, C]), 2);           // o servidor decide se a tela ja esta aberta
  assert.equal(await rodar([R, 'Matchmaking', R]), 2);  // alguem recusou e achou de novo
  assert.equal(await rodar([R, R], { quer: false }), 0); assert.equal(await rodar([R, C], { quer: false }), 1);
  assert.equal(await rodar([R, C], { mapa: 12 }), 0);
  assert.equal(await rodar([C, C, C, C], { abrir: n => n >= 3 }), 3); // false: tenta de novo no proximo passo
});

test('preferências: campos novos só aparecem quando valem', () => {
  assert.deepEqual(migrar({ principal: 'mid', rotas: {}, flash: 'D', flashVisto: 'F', abrirNaPartida: false }), { principal: 'mid', rotas: {}, flash: 'D', flashVisto: 'F', abrirNaPartida: false });
  assert.deepEqual(migrar({ principal: 'mid', rotas: {}, flash: 'X', abrirNaPartida: true }), { principal: 'mid', rotas: {} });
});
test('dica do OP.GG: reconhece inglês', () => {
  assert.equal(emIngles('Play safe until you hit level 6 and dodge the hook with your E.'), true);
  assert.equal(emIngles('Do not bet pulled by Darius during early levels.'), true);
  assert.equal(emIngles('Jogue recuado até o nível 6 e use o E para fugir do gancho.'), false); assert.equal(emIngles(null), false);
});
