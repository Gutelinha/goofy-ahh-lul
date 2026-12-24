import assert from 'node:assert/strict';
import test from 'node:test';
import { lerComp } from '../lib/composicao.mjs';
import { montar } from '../lib/conjunto.mjs';
import { perfilDeItens } from '../lib/conselhos.mjs';
import { efeitos } from '../lib/dados.mjs';
import { itensDaPartida, maisContraRival } from '../lib/itens.mjs';
import { motivosDe } from '../lib/necessidades.mjs';

const campeao = (id, chave, extras = {}) => ({
  id,
  chave,
  nome: chave,
  tags: [],
  dano: 'kPhysical',
  poder: 1,
  resistencia: 1,
  controle: 1,
  mobilidade: 2,
  ...extras,
});
const perfilDe = (numeros = {}) => ({ armadura: 0, mr: 0, vida: 0, critico: 0, ataque: 0, ...numeros });
const compras = (...linhas) =>
  linhas.map(([vez, id, play]) => ({ vez, id, nome: 'i' + id, play, win: play / 2 }));
const comp = (inimigos, champs, rota, perfil) => ({ ...lerComp({}, inimigos, champs, rota), perfil });
const TANQUES = {
  1: campeao(1, 'Malphite', { resistencia: 3 }),
  2: campeao(2, 'Sejuani'),
  3: campeao(3, 'Jinx'),
};
const CONTRA = { top: 1, jungle: 2, adc: 3 };
const JUNTA = {
  1: perfilDe({ armadura: 190, mr: 60 }),
  2: perfilDe({ armadura: 150, vida: 1600 }),
  3: perfilDe({ critico: 0.9, ataque: 0.6 }),
};

test('perfil: média do que o campeão junta, altura por altura', () => {
  const atributos = { 10: [80, 0, 300, 0, 0], 11: [0, 40, 0, 0.25, 0.4] };
  assert.deepEqual(perfilDeItens(compras([1, 10, 100], [1, 11, 100], [2, 10, 50]), atributos), {
    armadura: 120,
    mr: 20,
    vida: 450,
    critico: 0.125,
    ataque: 0.2,
  });
  assert.equal(perfilDeItens(compras([1, 10, 99]), atributos), null);
  assert.equal(perfilDeItens([], atributos), null); // amostra pequena não diz nada
});
test('contra armadura: sobe para quem compra Cutelo e nunca aparece em quem não compra', () => {
  const lutador = compras(
    [1, 10, 900],
    [2, 11, 400],
    [2, 12, 380],
    [2, 13, 370],
    [2, 14, 360],
    [2, 3071, 200],
  );
  const mago = compras([1, 10, 900], [2, 11, 400], [2, 3135, 150]);
  const montarBuild = (itens, inimigos, perfil) =>
    itensDaPartida(itens, null, comp(inimigos, TANQUES, 'top', perfil), {});
  assert.ok(!montarBuild(lutador, {}, {}).some(item => item.id === 3071));
  assert.match(
    montarBuild(lutador, CONTRA, JUNTA).find(item => item.id === 3071).motivos[0],
    /reduz a armadura de Malphite e Sejuani/,
  );
  const buildDoMago = montarBuild(mago, CONTRA, JUNTA);
  assert.ok(!buildDoMago.some(item => item.id === 3071));
  assert.match(buildDoMago.find(item => item.id === 3135).motivos[0], /resistência mágica de Malphite/);
  // Sem os números do OP.GG, vale a ficha do campeão: só o tanque conta.
  assert.match(
    montarBuild(lutador, CONTRA).find(item => item.id === 3071)?.motivos[0] ??
      motivosDe(3071, comp(CONTRA, TANQUES, 'top'), {})[0],
    /armadura de Malphite$/,
  );
});
test('o que o inimigo compra manda: tanque que faz dano não pede penetração', () => {
  assert.deepEqual(
    motivosDe(3071, comp({ top: 1 }, TANQUES, 'top', { 1: perfilDe({ armadura: 20 }) }), {}),
    [],
  );
  assert.match(motivosDe(3143, comp(CONTRA, TANQUES, 'top', JUNTA), {})[0], /crítico de Jinx/);
  assert.match(motivosDe(3110, comp(CONTRA, TANQUES, 'top', JUNTA), {})[0], /ataques de Jinx mais lentos/);
});
test('supressão, escudo e habilidade de entrada têm resposta própria', () => {
  const champs = { 1: campeao(1, 'Malzahar'), 2: campeao(2, 'Lulu'), 3: campeao(3, 'Leona') };
  const compDeles = comp({ mid: 1, adc: 2, support: 3 }, champs, 'top', {});
  assert.match(motivosDe(3139, compDeles, { 3139: ['limpaSi'] })[0], /supressão de Malzahar/);
  assert.match(motivosDe(6695, compDeles, {})[0], /escudos de Lulu/);
  assert.match(motivosDe(3814, compDeles, {})[0], /primeira habilidade de Leona/);
});
test('mais comprado contra o rival: só com diferença grande e amostra', () => {
  const champs = { 1: campeao(1, 'Karthus') };
  const compDeles = comp({ mid: 1 }, champs, 'mid', {});
  const geral = compras([2, 10, 9000], [2, 11, 1000]);
  assert.match(
    maisContraRival(geral, compras([2, 10, 700], [2, 11, 300]), compDeles)(11),
    /mais comprado contra Karthus: 30% contra 10% no geral/,
  );
  assert.equal(maisContraRival(geral, compras([2, 10, 70], [2, 11, 30]), compDeles)(11), null);
  assert.equal(maisContraRival(geral, compras([2, 10, 880], [2, 11, 120]), compDeles)(11), null);
});
test('atirador: seis itens na ordem em que costumam ser fechados, sem item de quem já ganha', () => {
  const itens = compras(
    [1, 10, 900],
    [2, 11, 800],
    [2, 3041, 700],
    [3, 12, 800],
    [4, 13, 700],
    [5, 14, 600],
    [6, 15, 500],
  );
  assert.deepEqual(
    itensDaPartida(itens, null, comp({}, {}, 'adc'), {}).map(item => item.id),
    [10, 11, 12, 13, 14, 15],
  );
});
test('cura deles: entre dois que não cabem juntos fica o corta-cura, e um só basta', () => {
  const itens = compras([1, 10, 900], [2, 3036, 700], [2, 3033, 150], [2, 3075, 150]);
  const catalogo = { 3033: ['cortacura', 'penArmadura'], 3036: ['penArmadura'], 3075: ['cortacura'] };
  const build = itensDaPartida(
    itens,
    null,
    comp({ top: 1, support: 2 }, { 1: campeao(1, 'Malphite'), 2: campeao(2, 'Soraka') }, 'adc', {
      1: perfilDe({ armadura: 190, vida: 1200 }),
    }),
    catalogo,
  );
  assert.ok(build.some(item => item.id === 3033));
  assert.ok(!build.some(item => item.id === 3036));
  assert.equal(build.filter(item => item.motivos.some(motivo => /cura/.test(motivo))).length, 1);
});
test('build de dano e build de magia do mesmo campeão não se misturam', () => {
  const itens = compras([1, 10, 900], [2, 11, 300], [2, 12, 250], [2, 21, 320]);
  const trincas = [
    { ids: [10, 11, 12], play: 800 },
    { ids: [20, 21, 22], play: 700 },
  ];
  const ordem = trincasUsadas =>
    itensDaPartida(itens, null, comp({}, {}, 'support'), {}, trincasUsadas).map(item => item.id);
  assert.deepEqual(ordem([]).slice(0, 2), [10, 21]);
  assert.equal(ordem(trincas).at(-1), 21);
});
test('penetração separa armadura de resistência mágica', () => {
  const efeitosDe = tipo => efeitos({ description: `<attention>35%</attention> ${tipo} Penetration` });
  assert.ok(efeitosDe('Armor').includes('penArmadura'));
  assert.ok(!efeitosDe('Armor').includes('penMagica'));
  assert.ok(efeitosDe('Magic').includes('penMagica'));
});
test('loja: mesmo motivo em uma seção só; fora da build vira "Também ajuda"', () => {
  const motivo = 'segura o dano físico de Zed';
  const plano = {
    partida: [
      { id: 1, motivos: [motivo] },
      { id: 2, motivos: [motivo] },
      { id: 3, motivos: [] },
    ],
    itensSup: [],
    iniciais: [],
    botasOpcoes: [],
    cenarios: [],
    situacionais: [
      { id: 4, motivos: ['quebra os escudos de Lulu'] },
      { id: 5, motivos: [] },
    ],
  };
  const secoes = Object.fromEntries(
    montar(plano, { id: 9, nome: 'Garen' }, () => true).blocks.map(bloco => [
      bloco.type,
      bloco.items.map(item => item.id),
    ]),
  );
  assert.deepEqual(secoes['Contra esta comp: ' + motivo], ['1', '2']);
  assert.deepEqual(secoes['Também ajuda: quebra os escudos de Lulu'], ['4']);
  assert.deepEqual(secoes['Opções para trocar'], ['5']);
});
