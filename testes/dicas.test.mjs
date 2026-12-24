import test from 'node:test';
import assert from 'node:assert/strict';
import { feiticosDaPartida, dicas, curva, alertas, cenarios } from '../lib/dicas.mjs';
import { lerComp } from '../lib/motor.mjs';

const c = (id, chave, x = {}) => ({ id, chave, nome: chave, tags: [], dano: 'kPhysical', poder: 1, resistencia: 1, controle: 1, mobilidade: 1, ...x });
const champs = { 1: c(1, 'Galio', { resistencia: 3 }), 2: c(2, 'Zed', { tags: ['Assassin'], mobilidade: 3 }), 3: c(3, 'Samira', { mobilidade: 3 }), 4: c(4, 'Soraka'), 5: c(5, 'Thresh'), 6: c(6, 'Jinx'), 7: c(7, 'Lissandra', { controle: 3 }), 8: c(8, 'Ashe', { controle: 3 }) };
const comp = (ini, rota = 'support') => lerComp({}, ini, champs, rota), par = (ids, play) => ({ ids, play });
const base = { eu: champs[1], partida: [], itens: {}, componentes: {}, curvas: {}, nomeItem: i => 'item' + i };

test('feiticos: Exhaust entra pela comp, so se jogadores do campeao usam', () => {
  const pares = [par([4, 7], 700), par([3, 4], 300)];
  const r = feiticosDaPartida(pares, comp({ mid: 2, adc: 3 }));
  assert.deepEqual(r.ids, [4, 7]); assert.deepEqual([r.trocas[0].de, r.trocas[0].para], [7, 3]); assert.match(r.trocas[0].txt, /guarde para Zed e Samira/);
  assert.equal(feiticosDaPartida(pares, comp({ support: 4 })).trocas.length, 0); // sem alvo, sem dica
  assert.equal(feiticosDaPartida([par([4, 7], 990), par([3, 4], 10)], comp({ mid: 2 })).trocas.length, 0); // 1% de uso
  assert.equal(feiticosDaPartida([par([3, 4], 9)], comp({ mid: 2 })).notas[0].id, 3); // ja leva: diz para quem guardar
  assert.equal(feiticosDaPartida([], comp({})), null);
});
test('feiticos: selva nunca troca Smite nem Flash', () => {
  assert.equal(feiticosDaPartida([par([4, 11], 90), par([4, 14], 40), par([3, 11], 40)], comp({ mid: 2, adc: 3, support: 4 }, 'jungle')).trocas.length, 0);
});
test('feiticos: opções vêm em pares, a recomendada na frente; na selva todas têm Smite', () => {
  const alta = feiticosDaPartida([par([4, 7], 700), par([3, 4], 300)], comp({ mid: 2, adc: 3 })).opcoes, baixa = feiticosDaPartida([par([4, 7], 900), par([3, 4], 100)], comp({ mid: 2 })).opcoes;
  assert.deepEqual(alta.map(o => [o.ids, o.recomendada]), [[[4, 3], true], [[4, 7], false]]);
  assert.deepEqual(baixa.map(o => [o.ids, o.recomendada]), [[[4, 7], true], [[4, 3], false]]);
  const selva = p => feiticosDaPartida(p, comp({ mid: 2 }, 'jungle')).opcoes;
  assert.deepEqual(selva([par([4, 11], 90), par([4, 14], 40)]).map(o => o.ids), [[4, 11]]); assert.deepEqual(selva([par([4, 14], 40)]), []);
});
test('feiticos: a comp pede, mas pouca gente leva: vira opção, não a recomendada', () => {
  const r = feiticosDaPartida([par([4, 21], 900), par([4, 6], 100)], comp({ top: 4, jungle: 5, mid: 6 }, 'adc'));
  assert.equal(r.trocas[0].para, 6); assert.equal(r.trocas[0].alta, true);
  assert.deepEqual(r.opcoes.map(o => [o.ids, o.recomendada]), [[[4, 21], true], [[4, 6], false]]);
});
test('feiticos: atirador ganha Cleanse contra controle que ela tira', () => {
  const r = feiticosDaPartida([par([4, 7], 60), par([1, 4], 40)], comp({ mid: 7, adc: 8 }, 'adc'));
  assert.equal(r.trocas[0].para, 1); assert.match(r.trocas[0].txt, /não tira arremesso/);
});
test('dicas: build aponta o item e o componente; sem corta-cura, avisa', () => {
  const d = { ...base, partida: [{ id: 3075, nome: 'Thornmail', motivos: [] }], itens: { 3075: ['cortacura'] }, componentes: { 3075: { id: 3076, nome: 'Bramble Vest', preco: 800 } } };
  assert.match(dicas(comp({ support: 4 }), d).find(x => x.g === 'Build').txt, /Thornmail.*Bramble Vest \(800/);
  assert.match(dicas(comp({ support: 4 }), base).find(x => x.g === 'Build').txt, /não tem corta-cura/);
});
test('dicas: confronto pede amostra; gancho so na rota de baixo; tudo vazio nao quebra', () => {
  const conf = (win, play) => dicas(comp({ support: 5 }), { ...base, confronto: { win, play, esperado: 0.5 } }).map(x => x.txt).join();
  const so = dicas(comp({ support: 5 }), { ...base, concluido: true, confronto: { win: 3000, play: 5000, esperado: 0.5 } }).map(x => x.txt).join(); assert.match(so, /Confronto bom contra [^(]+\(60,0% em 5\.000 jogos\)\./); assert.doesNotMatch(so, /Procure trocas/);
  assert.match(conf(2000, 5000), /difícil/); assert.match(conf(3000, 5000), /Confronto bom/); assert.doesNotMatch(conf(10, 100), /Confronto/);
  assert.match(conf(1, 2), /atrás das tropas/);
  assert.doesNotMatch(dicas(comp({ support: 5 }, 'top'), base).map(x => x.txt).join(), /tropas/);
  assert.deepEqual(dicas(comp({}), base), []);
});
test('curva: compara ate 25 min com 30 a 40', () => {
  assert.equal(curva([[0, 0.48], [30, 0.52], [35, 0.54]]).dif.toFixed(3), '0.050'); assert.equal(curva([[0, 0.5]]), null); assert.equal(curva(undefined), null);
  const t = dicas(comp({}), { ...base, curvas: { 1: [[0, 0.48], [30, 0.52], [35, 0.54]] } });
  assert.match(t[0].txt, /cresce com o tempo/);
});
test('alertas: ameaca com a resposta certa para cada rota', () => {
  const ch = { 1: c(1, 'Seraphine', { dano: 'kMagic' }), 2: c(2, 'Tryndamere'), 3: c(3, 'Malzahar'), 4: c(4, 'Teemo'), 5: c(5, 'Leona') };
  const a = (ini, rota) => alertas(lerComp({}, ini, ch, rota), { eu: ch[1], nomeItem: i => 'item' + i, nomeFeitico: i => 'feitico' + i });
  const s = a({ top: 2 }, 'support')[0];
  assert.match(s.faz, /no seu carry/); assert.deepEqual(s.respostas, [{ feitico: 3, txt: 'feitico3 ganha valor' }]);
  assert.match(a({ top: 2 }, 'adc')[0].faz, /em você/); assert.match(a({ top: 2 }, 'adc')[0].respostas[0].txt, /suporte/);
  assert.match(a({ mid: 3 }, 'adc')[0].respostas[0].txt, /item3140/); assert.equal(a({ mid: 3 }, 'support')[0].respostas.length, 0);
  assert.equal(a({ support: 5 }, 'support')[0].respostas[0].item, 3222);
  assert.deepEqual(a({ top: 4 }, 'support'), []); assert.deepEqual(a({}, 'mid'), []);
});

test('feiticos: Fantasma pede inimigos sem mobilidade, uso real e o Flash no lugar', () => {
  const lentos = { top: 1, mid: 7, adc: 8 }, pares = (a, b) => [par([4, 21], a), par([4, 6], b)];
  const r = feiticosDaPartida(pares(80, 20), comp(lentos, 'adc'));
  assert.deepEqual([r.trocas[0].de, r.trocas[0].para], [21, 6]); assert.match(r.trocas[0].txt, /pouca mobilidade/);
  assert.equal(feiticosDaPartida(pares(97, 3), comp(lentos, 'adc')).trocas.length, 0); // abaixo do piso de 4%
  assert.equal(feiticosDaPartida([par([4, 21], 80), par([6, 7], 20)], comp(lentos, 'adc')).trocas.length, 0); // eles trocam o Flash, nao a Barreira
  assert.ok(!feiticosDaPartida(pares(80, 20), comp({ top: 1, mid: 2, adc: 3 }, 'adc')).trocas.some(t => t.para === 6)); // eles tem mobilidade
  assert.ok(!feiticosDaPartida(pares(80, 20), comp({ mid: 7 }, 'adc')).trocas.length); // comp ainda incompleta
  assert.equal(feiticosDaPartida(pares(80, 20), comp(lentos)).trocas.filter(t => t.para === 6).length, 0); // suporte fica de fora
  assert.equal(feiticosDaPartida([par([4, 11], 80), par([6, 11], 20)], comp(lentos, 'jungle')).trocas.length, 0);
  assert.equal(feiticosDaPartida([par([4, 6], 9)], comp(lentos, 'adc')).notas[0].id, 6);
});

const cat = { 50: ['armadura'], 51: ['mr'], 52: ['armadura'], 53: ['penetracao'], 54: ['cortacura'] }, usado = (id, nome) => ({ id, nome, uso: 0.1, play: 100 });
const usados = [usado(50, 'Armadura A'), usado(51, 'Capa M'), usado(52, 'Armadura B'), usado(53, 'Fura F')];
const cena = (ini, x = {}, rota = 'support') => cenarios(comp(ini, rota), { eu: champs[1], usados, partida: [], itens: cat, botas: [], dicas: [], alertas: [], ...x });
test('cenarios: planos so com inimigos, de 2 a 4, citando item que existe', () => {
  assert.deepEqual(cena({}), []);
  const r = cena({ mid: 2, support: 4, adc: 8, top: 7, jungle: 3 });
  assert.equal(r.length, 4); assert.match(r[0].se, /^(Zed|Samira) sair na frente$/); assert.match(r[0].faca, /Inclua Armadura A\./);
  for (const rota of ['top', 'jungle', 'mid', 'adc', 'support']) for (const ini of [{ mid: 2 }, { support: 4 }, { top: 1 }]) { const n = cena(ini, {}, rota).length; assert.ok(n === 0 || n >= 2 && n <= 4, rota); }
  const nomes = cena({ mid: 2, support: 4, adc: 8 }).map(x => x.faca).join(' ').match(/(Inclua|Antecipe) [^.]+/g);
  assert.ok(nomes.every(n => usados.some(u => n.endsWith(u.nome))));
});
test('cenarios: nao repete item das dicas nem o primeiro da build; o que ja esta na build e antecipado', () => {
  const zed = x => cena({ mid: 2, adc: 8 }, x)[0].faca;
  assert.match(zed({ dicas: [{ txt: 'Compre Armadura A cedo.' }] }), /Inclua Armadura B/);
  assert.match(zed({ partida: [{ id: 50 }, { id: 52 }] }), /Antecipe Armadura B/);
  assert.doesNotMatch(zed({ usados: [] }), /Inclua|Antecipe/);
});
test('cenarios: dano magico pesa; sem item do campeao, vale a bota que ele usa', () => {
  const ch = { 1: c(1, 'Zed', { tags: ['Assassin'], poder: 3 }), 2: c(2, 'Syndra', { dano: 'kMagic', poder: 3 }), 3: c(3, 'Lux', { dano: 'kMagic', poder: 3 }) }, cp = lerComp({}, { mid: 1, top: 2, support: 3 }, ch, 'adc');
  const f = x => cenarios(cp, { eu: ch[1], usados, partida: [], itens: cat, botas: [], ...x }).find(s => /mágico/.test(s.se));
  assert.match(f({}).se, /Syndra e Lux/); assert.match(f({}).faca, /Inclua Capa M/);
  const bota = { id: 3111, nome: 'Passos', recomendada: false };
  assert.match(f({ usados: [], botas: [bota] }).faca, /Troque a bota por Passos/);
  assert.equal(f({ usados: [], botas: [{ ...bota, recomendada: true }] }), undefined); // ja e a bota recomendada
});
test('alertas antes de escolher: valem sem campeao meu e dizem a condicao do item de mago', () => {
  const ch = { 1: c(1, 'Karthus', { dano: 'kMagic' }), 2: c(2, 'Jinx') }, a = eu => alertas(lerComp({}, { adc: 1 }, ch, 'adc'), { eu, nomeItem: i => 'item' + i, nomeFeitico: i => 'feitico' + i })[0].respostas.map(r => r.txt).join();
  assert.match(a(null), /item3157 ganha valor se você for de mago/);
  assert.doesNotMatch(a(ch[2]), /item3157/); assert.match(a(ch[1]), /item3157 ganha valor$/);
});
