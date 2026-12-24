import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../lib/motor.mjs';
import { lerCompacto, nomeOpgg } from '../lib/opgg.mjs';
import { resumirSessao, aplicarRunas, pastaInstalada, PREFIXO } from '../lib/lcu.mjs';
import { deveAbrir } from '../lib/janela.mjs';
import { valido, sugerir, migrar } from '../lib/preferencias.mjs';

const c = (id, chave, x = {}) => ({ id, chave, nome: chave, tags: [], dano: 'kPhysical', poder: 1, resistencia: 1, controle: 1, mobilidade: 1, ...x });
const arvore = (id, b) => ({ id, slots: [0, 1, 2, 3].map(s => ({ runes: [1, 2, 3].map(n => ({ id: b + s * 10 + n })) })) });

test('formato compacto do OP.GG', () => {
  const r = lerCompacto('class R: data\nclass D: l,n\nclass S: nome,v\n\nR(D([S("Vel\'Koz (a, b)",0.5),S("K\\"x",-1)],None))');
  assert.deepEqual(r, { data: { l: [{ nome: "Vel'Koz (a, b)", v: 0.5 }, { nome: 'K"x', v: -1 }], n: null } });
  assert.throws(() => lerCompacto('class R: a\n\nR([1,2'));
  assert.equal(nomeOpgg('Nunu & Willump'), 'NUNU_WILLUMP');
});
test('amostra pequena nao vence amostra grande', () => assert.ok(M.encolher(12, 20, 0.5, 300) < M.encolher(2650, 5000, 0.5, 300)));
test('posicoes dos inimigos', () => {
  const pp = { top: { 1: { role_rate: 0.9 } }, jungle: { 2: { role_rate: 1 } }, mid: { 3: { role_rate: 0.6 } }, adc: { 4: { role_rate: 1 } }, support: { 3: { role_rate: 0.4 }, 5: { role_rate: 1 } } };
  assert.deepEqual(M.deduzirPosicoes([5, 3, 1, 4, 2], pp), { top: 1, jungle: 2, mid: 3, adc: 4, support: 5 });
  assert.deepEqual(M.deduzirPosicoes([5], pp), { support: 5 });
  assert.equal(M.deduzirPosicoes([3, 5], pp, { support: 3 }).support, 3);
});
test('picks: confronto muda a ordem; ban, pick e posse filtram', () => {
  const champs = { 1: c(1, 'Leona'), 2: c(2, 'Lulu'), 3: c(3, 'Morgana'), 4: c(4, 'Jinx') };
  const s = { win: 5000, play: 10000, pick_rate: 0.1 };
  const d = { champs, posicoes: { support: { 1: s, 2: s, 3: s }, adc: {} }, sinergia: {}, matriz: { 1: { 3: { play: 3000, win: 1350 } }, 2: { 3: { play: 3000, win: 1650 } } } };
  const r = M.recomendarPicks(d, { aliados: {}, inimigos: { support: 3 } }, null);
  assert.deepEqual(r.map(x => x.id), [2, 1]);
  assert.deepEqual(M.recomendarPicks(d, { aliados: {}, inimigos: { support: 3 }, bans: [2] }, null).map(x => x.id), [1]);
  assert.deepEqual(M.recomendarPicks(d, { aliados: {}, inimigos: {} }, { disponiveis: [2], maestria: {} }, { soMeus: true }).map(x => x.id), [2]);
});
test('runas: amostra minuscula nao passa a pagina consolidada', () => {
  const p = (n, play, win) => ({ primary_page_id: 1, secondary_page_id: 2, primary_rune_ids: [n], secondary_rune_ids: [5, 6], stat_mod_ids: [7], play, win });
  const r = M.recomendarRunas([p(1, 857, 443), p(2, 7389, 3800)], [p(1, 42, 21), p(2, 567, 286)], 0.51);
  assert.equal(r[0].perks[0], 2); assert.equal(r.length, 2);
});
test('itens: soma confrontos e aceita a linha geral maior', () => {
  const x = (ids, play) => ({ ids, ids_names: ids, play });
  assert.deepEqual(M.somar([[x([1, 2], 2)], [x([1, 2], 3), x([3], 4)]], [x([3], 900)], 2).map(i => i.play), [900, 5]);
});
test('runas: valida estrutura', () => {
  const a = [arvore(8000, 100), arvore(8400, 200)], ok = [101, 111, 121, 131, 211, 221, 5008, 5008, 5011];
  const v = (perks, x = {}) => M.perksValidos({ principal: 8000, secundaria: 8400, perks, ...x }, a);
  assert.ok(v(ok)); assert.ok(!v(ok.with(5, 212))); assert.ok(!v(ok.with(4, 201))); assert.ok(!v(ok.with(8, 5008))); assert.ok(!v(ok, { secundaria: 8000 })); assert.ok(!v('x'));
});
test('sessao: nao vaza jogador e le bans, intencao e trava', () => {
  const r = resumirSessao({ localPlayerCellId: 1, bans: { myTeamBans: [], theirTeamBans: [] },
    actions: [[{ type: 'ban', completed: true, championId: 9, actorCellId: 0 }, { type: 'ban', completed: false, championId: 8, actorCellId: 1 }], [{ type: 'pick', completed: true, championId: 4, actorCellId: 0 }]],
    myTeam: [{ cellId: 0, championId: 4, assignedPosition: 'bottom', puuid: 'SEGREDO', gameName: 'Fulano' }, { cellId: 1, championId: 0, championPickIntent: 1, assignedPosition: 'utility' }], theirTeam: [{ cellId: 5, championId: 0, puuid: 'SEGREDO' }, { cellId: 6, championId: 3 }] });
  assert.deepEqual(r.bans, [9]); assert.equal(r.inimigos.length, 1);
  const b = resumirSessao({ bans: { myTeamBans: [7, 0], theirTeamBans: [7] }, actions: [[{ type: 'ban', completed: true, championId: 8, isAllyAction: false }, { type: 'ban', completed: true, championId: 7, isAllyAction: true }, { type: 'ban', completed: false, championId: 5, isAllyAction: true }]] });
  assert.deepEqual([b.bans, b.bansNossos, b.bansDeles], [[7, 8], [7], [7, 8]]);
  assert.deepEqual(r.aliados[1], { id: 1, pos: 'support', travado: false, eu: true }); assert.equal(r.aliados[0].travado, true);
  assert.ok(!/SEGREDO|Fulano/.test(JSON.stringify(r)));
});
const cliente = (paginas, cabe = true) => { const log = []; return [log, async (rota, metodo = 'GET', corpo) => { if (metodo !== 'GET') log.push([metodo, rota, corpo]); return rota.endsWith('/inventory') ? { canAddCustomPage: cabe } : paginas; }]; };
const pg = { nome: 'Leona', principal: 8400, secundaria: 8000, perks: [1] };
test('aplicar runas: nunca toca nas paginas do jogador', async () => {
  const dele = { id: 7, name: 'Minha', isDeletable: true };
  let [log, req] = cliente([dele]);
  assert.equal((await aplicarRunas(pg, req)).acao, 'criada'); assert.deepEqual(log.map(l => l.slice(0, 2)), [['POST', '/lol-perks/v1/pages']]);
  [log, req] = cliente([dele, { id: 8, name: PREFIXO + 'Lulu', isDeletable: true }]);
  assert.equal((await aplicarRunas(pg, req)).acao, 'atualizada'); assert.ok(log.every(l => !l[1].includes('/7'))); assert.equal(log[1][2], 8);
  [log, req] = cliente([dele], false);
  await assert.rejects(aplicarRunas(pg, req), /Sem espaço/); assert.equal(log.length, 0);
});

test('itens da partida: comp inimiga puxa corta-cura, sem ela fica o padrao', () => {
  const cat = { 10: [], 11: [], 12: ['cortacura', 'armadura'], 13: ['cortacura'], 14: ['limpa'] };
  const l = [[1, 10, 900], [1, 11, 100], [2, 11, 500], [2, 12, 200], [2, 13, 150], [2, 14, 150], [3, 9, 3]].map(([vez, id, play]) => ({ vez, id, nome: 'i' + id, play, win: play / 2 }));
  const ids = ini => M.itensDaPartida(l, null, M.lerComp({}, ini, champs), cat);
  const champs = { 1: c(1, 'Soraka'), 2: c(2, 'Aatrox'), 3: c(3, 'Ashe', { controle: 3 }), 4: c(4, 'Malphite', { controle: 3 }), 5: c(5, 'Lissandra', { controle: 3 }) };
  assert.deepEqual(ids({}).map(x => x.id).slice(0, 3), [10, 11, 12]);
  const r = ids({ support: 1, top: 2 });
  assert.equal(r[1].id, 12); assert.match(r[1].motivos[0], /Aatrox/); assert.ok(r.filter(x => x.motivos.length).length === 1); // um corta-cura basta
  assert.ok(ids({ adc: 3, mid: 5 }).find(x => x.id === 14).motivos.length);
  assert.equal(ids({ top: 4, mid: 5 }).find(x => x.id === 14)?.motivos.length ?? 0, 0); // arremesso nao conta
  assert.ok(!ids({}).some(x => x.id === 9)); assert.deepEqual(M.itensDaPartida([], null, M.lerComp({}, {}, {}), {}), []);
});

test('pasta do LoL e trio de cada pessoa', () => {
  assert.equal(pastaInstalada('a: 1\r\nproduct_install_full_path: "E:/Jogos/League of Legends"\r\nb: 2'), 'E:/Jogos/League of Legends');
  assert.equal(pastaInstalada('nada'), null);
  const s = { 1: { play: 9, role_rate: 1 }, 2: { play: 5, role_rate: 1 }, 3: { play: 7, role_rate: 1 }, 4: { play: 99, role_rate: 0.1 } };
  assert.deepEqual(sugerir(s, { 2: 500, 4: 999 }), { trio: [2, 1, 3], usar: false });
  assert.ok(valido({ trio: [1, 2, 3] }, s)); assert.ok(!valido({ trio: [1, 1, 3] }, s)); assert.ok(!valido({ trio: [1, 2, 77] }, s)); assert.ok(!valido(null, s));
});

test('bans do trio: pesa os tres juntos e a popularidade', () => {
  const s = pick_rate => ({ win: 5000, play: 10000, pick_rate }), d = (w) => ({ play: 4000, win: 4000 * w });
  const e = { posicoes: { support: { 1: s(.05), 2: s(.05), 3: s(.05), 7: s(.1), 8: s(.1), 9: s(.01) } },
    matriz: { 1: { 7: d(.46), 8: d(.40), 9: d(.44) }, 2: { 7: d(.46), 8: d(.56), 9: d(.44) }, 3: { 7: d(.46), 8: d(.56), 9: d(.44) } } };
  assert.deepEqual(M.bansDoTrio(e, [1, 2, 3], new Set()).map(b => b.id), [7, 9]); // 8 so atrapalha um e ajuda dois
  assert.deepEqual(M.bansDoTrio(e, [1, 2, 3], new Set([7])).map(b => b.id), [9]);
});
test('abre sozinho em qualquer rota, so em Summoners Rift', () => {
  const s = p => ({ localPlayerCellId: 1, myTeam: [{ cellId: 1, assignedPosition: p }] });
  assert.ok(deveAbrir(s('utility'), 11)); assert.ok(deveAbrir(s(''), 11)); for (const p of ['top', 'jungle', 'middle', 'bottom']) assert.ok(deveAbrir(s(p), 11)); assert.ok(!deveAbrir(s(''), 12)); assert.ok(!deveAbrir(null, 11));
});

test('preferencias antigas viram as do suporte', () => {
  assert.deepEqual(migrar({ trio: [1, 2, 3], usar: true }), { principal: 'support', rotas: { support: { trio: [1, 2, 3], usar: true } } });
  assert.deepEqual(migrar({ principal: 'mid', rotas: { mid: 1 } }), { principal: 'mid', rotas: { mid: 1 } });
  assert.deepEqual(migrar({ principal: 'xx' }), { principal: null, rotas: {} });
});
test('picks por rota: usa o rival e o parceiro da rota pedida', () => {
  const champs = Object.fromEntries([1, 2, 3, 4].map(i => [i, c(i, 'C' + i)])), s = { win: 5000, play: 10000, pick_rate: 0.1 };
  for (const rota of M.POSICOES) {
    const par = M.PARCEIRO[rota], posicoes = Object.fromEntries(M.POSICOES.map(p => [p, {}]));
    posicoes[rota] = { 1: s, 2: s, 3: s }; posicoes[par] = { ...posicoes[par], 4: s };
    const d = { champs, rota, posicoes, matriz: { 1: { 3: { play: 9000, win: 4050 } }, 2: { 3: { play: 9000, win: 4950 } } }, sinergia: { 4: { 1: { play: 5000, win: 2500 }, 2: { play: 5000, win: 2700 } } } };
    const r = M.recomendarPicks(d, { aliados: { [par]: 4 }, inimigos: { [rota]: 3 } }, null);
    assert.deepEqual(r.map(x => x.id), [2, 1], rota);
    assert.equal(r[0].partes.find(p => p.tipo === 'sinergia').com, 4, rota);
    assert.ok(r[0].partes.some(p => p.tipo === 'matchup'), rota);
  }
});
test('itens por rota: suporte 4, atirador 6, demais 5; atirador que se limpa', () => {
  const l = [1, 2, 3, 4, 5, 6].flatMap(v => [0, 1].map(k => ({ vez: v, id: v * 10 + k, nome: 'i', play: 900 - k * 500, win: 450 - k * 250 })));
  const n = rota => M.itensDaPartida(l, null, M.lerComp({}, {}, {}, rota), {}).length;
  assert.equal(n('support'), 4); assert.equal(n('adc'), 6); for (const p of ['top', 'jungle', 'mid']) assert.equal(n(p), 5, p);
  const champs = { 3: c(3, 'Ashe', { controle: 3 }), 5: c(5, 'Lissandra', { controle: 3 }) };
  const q = [{ vez: 1, id: 1, nome: 'a', play: 900, win: 450 }, { vez: 2, id: 2, nome: 'b', play: 500, win: 250 }, { vez: 2, id: 3, nome: 'c', play: 250, win: 125 }];
  const r = M.itensDaPartida(q, null, M.lerComp({}, { adc: 3, mid: 5 }, champs, 'adc'), { 3: ['limpaSi'] });
  assert.ok(r.find(x => x.id === 3)?.motivos.length);
});

test('botas: a desta comp primeiro, outras com uso real e sua condicao', () => {
  const b = (id, play) => ({ ids: [id], ids_names: ['b' + id], play }), l = [b(3158, 600), b(3009, 200), b(3111, 120), b(3047, 50), b(3020, 30)];
  const champs = { 1: c(1, 'Leona', { controle: 3 }), 2: c(2, 'Ashe', { controle: 3 }), 3: c(3, 'Lissandra', { controle: 3 }) };
  const r = M.opcoesDeBotas(l, M.lerComp({}, { support: 1, adc: 2, mid: 3 }, champs));
  assert.deepEqual(r.map(x => x.id), [3111, 3158, 3009]); assert.deepEqual(r.map(x => x.recomendada), [true, false, false]);
  assert.match(r[0].se, /Leona, Ashe e Lissandra/); assert.match(r[0].motivo, /muito controle/); assert.ok(r.every(x => x.se)); assert.equal(r[1].motivo, null);
  assert.deepEqual(M.opcoesDeBotas(l, M.lerComp({}, {}, {})).map(x => x.id), [3158, 3009, 3111]); // sem comp, vale o uso
  assert.deepEqual(M.opcoesDeBotas([b(3006, 960), b(3008, 40)], M.lerComp({}, {}, {})).map(x => x.id), [3006]); // 4% nao e opcao
  assert.equal(M.opcoesDeBotas([b(9999, 10)], M.lerComp({}, {}, {}))[0].se, null); assert.deepEqual(M.opcoesDeBotas([], M.lerComp({}, {}, {})), []);
});
test('itens usados: do 2o item em diante, cada altura pesa igual, com piso de amostra', () => {
  const i = (vez, id, play) => ({ vez, id, nome: 'i' + id, play, win: 0 });
  assert.deepEqual(M.itensUsados([i(1, 1, 900), i(2, 2, 300), i(3, 2, 100), i(2, 3, 500), i(4, 4, 20)]).map(x => x.id), [2, 3]); assert.deepEqual(M.itensUsados([]), []);
  // Raro no geral, mas comprado contra este rival: entra.
  const muitos = [i(2, 2, 9000), i(2, 7, 50)]; assert.deepEqual(M.itensUsados(muitos).map(x => x.id), [2]); assert.deepEqual(M.itensUsados(muitos, 'top', [i(2, 2, 700), i(2, 7, 60)]).map(x => x.id), [2, 7]);
});

test('itens da partida: nunca junta dois que o jogo limita a um, e fica o que responde a comp', () => {
  const cat = { 3033: ['cortacura'], 3036: [] }, champs = { 1: c(1, 'Soraka'), 2: c(2, 'Aatrox') };
  const l = [[1, 10, 900], [2, 3036, 600], [2, 3033, 100], [2, 11, 300]].map(([vez, id, play]) => ({ vez, id, nome: 'i' + id, play, win: play / 2 }));
  const ids = ini => M.itensDaPartida(l, null, M.lerComp({}, ini, champs), cat).map(x => x.id);
  assert.deepEqual(ids({}), [10, 3036, 11]);
  assert.ok(ids({ support: 1, top: 2 }).includes(3033)); assert.ok(!ids({ support: 1, top: 2 }).includes(3036));
});
