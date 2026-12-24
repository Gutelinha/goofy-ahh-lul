import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../lib/motor.mjs';
import { perfilDeItens } from '../lib/conselhos.mjs';
import { efeitos } from '../lib/dados.mjs';
import { montar } from '../lib/conjunto.mjs';

const c = (id, chave, x = {}) => ({ id, chave, nome: chave, tags: [], dano: 'kPhysical', poder: 1, resistencia: 1, controle: 1, mobilidade: 2, ...x });
const p = (x = {}) => ({ armadura: 0, mr: 0, vida: 0, critico: 0, ataque: 0, ...x });
const l = (...x) => x.map(([vez, id, play]) => ({ vez, id, nome: 'i' + id, play, win: play / 2 }));
const comp = (inimigos, champs, rota, perfil) => ({ ...M.lerComp({}, inimigos, champs, rota), perfil });
const TANQUES = { 1: c(1, 'Malphite', { resistencia: 3 }), 2: c(2, 'Sejuani'), 3: c(3, 'Jinx') }, CONTRA = { top: 1, jungle: 2, adc: 3 };
const JUNTA = { 1: p({ armadura: 190, mr: 60 }), 2: p({ armadura: 150, vida: 1600 }), 3: p({ critico: 0.9, ataque: 0.6 }) };

test('perfil: media do que o campeao junta, altura por altura', () => {
  const n = { 10: [80, 0, 300, 0, 0], 11: [0, 40, 0, 0.25, 0.4] };
  assert.deepEqual(perfilDeItens(l([1, 10, 100], [1, 11, 100], [2, 10, 50]), n), { armadura: 120, mr: 20, vida: 450, critico: 0.125, ataque: 0.2 });
  assert.equal(perfilDeItens(l([1, 10, 99]), n), null); assert.equal(perfilDeItens([], n), null); // amostra pequena nao diz nada
});
test('contra armadura: sobe para quem compra Cutelo e nunca aparece em quem nao compra', () => {
  const lutador = l([1, 10, 900], [2, 11, 400], [2, 12, 380], [2, 13, 370], [2, 14, 360], [2, 3071, 200]), mago = l([1, 10, 900], [2, 11, 400], [2, 3135, 150]);
  const ids = (itens, i, perfil) => M.itensDaPartida(itens, null, comp(i, TANQUES, 'top', perfil), {});
  assert.ok(!ids(lutador, {}, {}).some(x => x.id === 3071));
  assert.match(ids(lutador, CONTRA, JUNTA).find(x => x.id === 3071).motivos[0], /reduz a armadura de Malphite e Sejuani/);
  const m = ids(mago, CONTRA, JUNTA); assert.ok(!m.some(x => x.id === 3071)); assert.match(m.find(x => x.id === 3135).motivos[0], /resistência mágica de Malphite/);
  // Sem os numeros do OP.GG, vale a ficha do campeao: so o tanque conta.
  assert.match(ids(lutador, CONTRA).find(x => x.id === 3071)?.motivos[0] ?? M.motivosDe(3071, comp(CONTRA, TANQUES, 'top'), {})[0], /armadura de Malphite$/);
});
test('o que o inimigo compra manda: tanque que faz dano nao pede penetracao', () => {
  assert.deepEqual(M.motivosDe(3071, comp({ top: 1 }, TANQUES, 'top', { 1: p({ armadura: 20 }) }), {}), []);
  assert.match(M.motivosDe(3143, comp(CONTRA, TANQUES, 'top', JUNTA), {})[0], /crítico de Jinx/);
  assert.match(M.motivosDe(3110, comp(CONTRA, TANQUES, 'top', JUNTA), {})[0], /ataques de Jinx mais lentos/);
});
test('supressao, escudo e habilidade de entrada tem resposta propria', () => {
  const champs = { 1: c(1, 'Malzahar'), 2: c(2, 'Lulu'), 3: c(3, 'Leona') }, x = comp({ mid: 1, adc: 2, support: 3 }, champs, 'top', {});
  assert.match(M.motivosDe(3139, x, { 3139: ['limpaSi'] })[0], /supressão de Malzahar/); assert.match(M.motivosDe(6695, x, {})[0], /escudos de Lulu/); assert.match(M.motivosDe(3814, x, {})[0], /primeira habilidade de Leona/);
});
test('mais comprado contra o rival: so com diferenca grande e amostra', () => {
  const champs = { 1: c(1, 'Karthus') }, x = comp({ mid: 1 }, champs, 'mid', {}), geral = l([2, 10, 9000], [2, 11, 1000]);
  assert.match(M.maisContraRival(geral, l([2, 10, 700], [2, 11, 300]), x)(11), /mais comprado contra Karthus: 30% contra 10% no geral/);
  assert.equal(M.maisContraRival(geral, l([2, 10, 70], [2, 11, 30]), x)(11), null); assert.equal(M.maisContraRival(geral, l([2, 10, 880], [2, 11, 120]), x)(11), null);
});
test('atirador: seis itens na ordem em que costumam ser fechados, sem item de quem ja ganha', () => {
  const itens = l([1, 10, 900], [2, 11, 800], [2, 3041, 700], [3, 12, 800], [4, 13, 700], [5, 14, 600], [6, 15, 500]);
  assert.deepEqual(M.itensDaPartida(itens, null, comp({}, {}, 'adc'), {}).map(x => x.id), [10, 11, 12, 13, 14, 15]);
});
test('cura deles: entre dois que nao cabem juntos fica o corta-cura, e um so basta', () => {
  const itens = l([1, 10, 900], [2, 3036, 700], [2, 3033, 150], [2, 3075, 150]), cat = { 3033: ['cortacura', 'penArmadura'], 3036: ['penArmadura'], 3075: ['cortacura'] };
  const r = M.itensDaPartida(itens, null, comp({ top: 1, support: 2 }, { 1: c(1, 'Malphite'), 2: c(2, 'Soraka') }, 'adc', { 1: p({ armadura: 190, vida: 1200 }) }), cat);
  assert.ok(r.some(x => x.id === 3033)); assert.ok(!r.some(x => x.id === 3036)); assert.equal(r.filter(x => x.motivos.some(t => /cura/.test(t))).length, 1);
});
test('build de dano e build de magia do mesmo campeao nao se misturam', () => {
  const itens = l([1, 10, 900], [2, 11, 300], [2, 12, 250], [2, 21, 320]), trincas = [{ ids: [10, 11, 12], play: 800 }, { ids: [20, 21, 22], play: 700 }];
  const ordem = t => M.itensDaPartida(itens, null, comp({}, {}, 'support'), {}, t).map(x => x.id);
  assert.deepEqual(ordem([]).slice(0, 2), [10, 21]); assert.equal(ordem(trincas).at(-1), 21);
});
test('penetracao separa armadura de resistencia magica', () => {
  const d = t => efeitos({ description: `<attention>35%</attention> ${t} Penetration` });
  assert.ok(d('Armor').includes('penArmadura')); assert.ok(!d('Armor').includes('penMagica')); assert.ok(d('Magic').includes('penMagica'));
});
test('loja: mesmo motivo em uma secao so; fora da build vira "Também ajuda"', () => {
  const m = 'segura o dano físico de Zed', x = { partida: [{ id: 1, motivos: [m] }, { id: 2, motivos: [m] }, { id: 3, motivos: [] }], itensSup: [], iniciais: [], botasOpcoes: [], cenarios: [], situacionais: [{ id: 4, motivos: ['quebra os escudos de Lulu'] }, { id: 5, motivos: [] }] };
  const s = Object.fromEntries(montar(x, { id: 9, nome: 'Garen' }, () => true).blocks.map(b => [b.type, b.items.map(i => i.id)]));
  assert.deepEqual(s['Contra esta comp: ' + m], ['1', '2']); assert.deepEqual(s['Também ajuda: quebra os escudos de Lulu'], ['4']); assert.deepEqual(s['Opções para trocar'], ['5']);
});
