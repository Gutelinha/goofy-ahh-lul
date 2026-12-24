import assert from 'node:assert/strict';
import test from 'node:test';
import { alertas } from '../lib/alertas.mjs';
import { cenarios } from '../lib/cenarios.mjs';
import { lerComp } from '../lib/composicao.mjs';
import { dicas } from '../lib/dicas.mjs';
import { lerCurva } from '../lib/estatistica.mjs';
import { feiticosDaPartida } from '../lib/feiticos.mjs';

const campeao = (id, chave, extras = {}) => ({
  id,
  chave,
  nome: chave,
  tags: [],
  dano: 'kPhysical',
  poder: 1,
  resistencia: 1,
  controle: 1,
  mobilidade: 1,
  ...extras,
});
const CAMPEOES = {
  1: campeao(1, 'Galio', { resistencia: 3 }),
  2: campeao(2, 'Zed', { tags: ['Assassin'], mobilidade: 3 }),
  3: campeao(3, 'Samira', { mobilidade: 3 }),
  4: campeao(4, 'Soraka'),
  5: campeao(5, 'Thresh'),
  6: campeao(6, 'Jinx'),
  7: campeao(7, 'Lissandra', { controle: 3 }),
  8: campeao(8, 'Ashe', { controle: 3 }),
};
const comp = (inimigos, rota = 'support') => lerComp({}, inimigos, CAMPEOES, rota);
const parUsado = (ids, play) => ({ ids, play });
const base = {
  eu: CAMPEOES[1],
  partida: [],
  itens: {},
  componentes: {},
  curvas: {},
  nomeItem: id => 'item' + id,
};

test('feitiços: Exhaust entra pela comp, só se jogadores do campeão usam', () => {
  const pares = [parUsado([4, 7], 700), parUsado([3, 4], 300)];
  const feiticos = feiticosDaPartida(pares, comp({ mid: 2, adc: 3 }));
  assert.deepEqual(feiticos.ids, [4, 7]);
  assert.deepEqual([feiticos.trocas[0].de, feiticos.trocas[0].para], [7, 3]);
  assert.match(feiticos.trocas[0].txt, /guarde para Zed e Samira/);
  assert.equal(feiticosDaPartida(pares, comp({ support: 4 })).trocas.length, 0); // sem alvo, sem dica
  assert.equal(
    feiticosDaPartida([parUsado([4, 7], 990), parUsado([3, 4], 10)], comp({ mid: 2 })).trocas.length,
    0,
  ); // 1% de uso
  assert.equal(feiticosDaPartida([parUsado([3, 4], 9)], comp({ mid: 2 })).notas[0].id, 3); // já leva: diz para quem guardar
  assert.equal(feiticosDaPartida([], comp({})), null);
});
test('feitiços: selva nunca troca Smite nem Flash', () => {
  assert.equal(
    feiticosDaPartida(
      [parUsado([4, 11], 90), parUsado([4, 14], 40), parUsado([3, 11], 40)],
      comp({ mid: 2, adc: 3, support: 4 }, 'jungle'),
    ).trocas.length,
    0,
  );
});
test('feitiços: opções vêm em pares, a recomendada na frente; na selva todas têm Smite', () => {
  const muitoUsada = feiticosDaPartida(
    [parUsado([4, 7], 700), parUsado([3, 4], 300)],
    comp({ mid: 2, adc: 3 }),
  ).opcoes;
  const poucoUsada = feiticosDaPartida(
    [parUsado([4, 7], 900), parUsado([3, 4], 100)],
    comp({ mid: 2 }),
  ).opcoes;
  assert.deepEqual(
    muitoUsada.map(opcao => [opcao.ids, opcao.recomendada]),
    [
      [[4, 3], true],
      [[4, 7], false],
    ],
  );
  assert.deepEqual(
    poucoUsada.map(opcao => [opcao.ids, opcao.recomendada]),
    [
      [[4, 7], true],
      [[4, 3], false],
    ],
  );
  const opcoesNaSelva = pares => feiticosDaPartida(pares, comp({ mid: 2 }, 'jungle')).opcoes;
  assert.deepEqual(
    opcoesNaSelva([parUsado([4, 11], 90), parUsado([4, 14], 40)]).map(opcao => opcao.ids),
    [[4, 11]],
  );
  assert.deepEqual(opcoesNaSelva([parUsado([4, 14], 40)]), []);
});
test('feitiços: a comp pede, mas pouca gente leva: vira opção, não a recomendada', () => {
  const feiticos = feiticosDaPartida(
    [parUsado([4, 21], 900), parUsado([4, 6], 100)],
    comp({ top: 4, jungle: 5, mid: 6 }, 'adc'),
  );
  assert.equal(feiticos.trocas[0].para, 6);
  assert.equal(feiticos.trocas[0].alta, true);
  assert.deepEqual(
    feiticos.opcoes.map(opcao => [opcao.ids, opcao.recomendada]),
    [
      [[4, 21], true],
      [[4, 6], false],
    ],
  );
});
test('feitiços: atirador ganha Cleanse contra controle que ela tira', () => {
  const feiticos = feiticosDaPartida(
    [parUsado([4, 7], 60), parUsado([1, 4], 40)],
    comp({ mid: 7, adc: 8 }, 'adc'),
  );
  assert.equal(feiticos.trocas[0].para, 1);
  assert.match(feiticos.trocas[0].txt, /não tira arremesso/);
});
test('dicas: build aponta o item e o componente; sem corta-cura, avisa', () => {
  const dados = {
    ...base,
    partida: [{ id: 3075, nome: 'Thornmail', motivos: [] }],
    itens: { 3075: ['cortacura'] },
    componentes: { 3075: { id: 3076, nome: 'Bramble Vest', preco: 800 } },
  };
  assert.match(
    dicas(comp({ support: 4 }), dados).find(dica => dica.g === 'Build').txt,
    /Thornmail.*Bramble Vest \(800/,
  );
  assert.match(dicas(comp({ support: 4 }), base).find(dica => dica.g === 'Build').txt, /não tem corta-cura/);
});
test('dicas: confronto pede amostra; gancho só na rota de baixo; tudo vazio não quebra', () => {
  const textoDoConfronto = (win, play) =>
    dicas(comp({ support: 5 }), { ...base, confronto: { win, play, esperado: 0.5 } })
      .map(dica => dica.txt)
      .join();
  const semConselho = dicas(comp({ support: 5 }), {
    ...base,
    concluido: true,
    confronto: { win: 3000, play: 5000, esperado: 0.5 },
  })
    .map(dica => dica.txt)
    .join();
  assert.match(semConselho, /Confronto bom contra [^(]+\(60,0% em 5\.000 jogos\)\./);
  assert.doesNotMatch(semConselho, /Procure trocas/);
  assert.match(textoDoConfronto(2000, 5000), /difícil/);
  assert.match(textoDoConfronto(3000, 5000), /Confronto bom/);
  assert.doesNotMatch(textoDoConfronto(10, 100), /Confronto/);
  assert.match(textoDoConfronto(1, 2), /atrás das tropas/);
  assert.doesNotMatch(
    dicas(comp({ support: 5 }, 'top'), base)
      .map(dica => dica.txt)
      .join(),
    /tropas/,
  );
  assert.deepEqual(dicas(comp({}), base), []);
});
test('curva: compara até 25 min com 30 a 40', () => {
  assert.equal(
    lerCurva([
      [0, 0.48],
      [30, 0.52],
      [35, 0.54],
    ]).dif.toFixed(3),
    '0.050',
  );
  assert.equal(lerCurva([[0, 0.5]]), null);
  assert.equal(lerCurva(undefined), null);
  const dicasDaCurva = dicas(comp({}), {
    ...base,
    curvas: {
      1: [
        [0, 0.48],
        [30, 0.52],
        [35, 0.54],
      ],
    },
  });
  assert.match(dicasDaCurva[0].txt, /cresce com o tempo/);
});
test('alertas: ameaça com a resposta certa para cada rota', () => {
  const campeoes = {
    1: campeao(1, 'Seraphine', { dano: 'kMagic' }),
    2: campeao(2, 'Tryndamere'),
    3: campeao(3, 'Malzahar'),
    4: campeao(4, 'Teemo'),
    5: campeao(5, 'Leona'),
  };
  const alertasDe = (inimigos, rota) =>
    alertas(lerComp({}, inimigos, campeoes, rota), {
      eu: campeoes[1],
      nomeItem: id => 'item' + id,
      nomeFeitico: id => 'feitico' + id,
    });
  const doTryndamere = alertasDe({ top: 2 }, 'support')[0];
  assert.match(doTryndamere.faz, /no seu carry/);
  assert.deepEqual(doTryndamere.respostas, [{ feitico: 3, txt: 'feitico3 ganha valor' }]);
  assert.match(alertasDe({ top: 2 }, 'adc')[0].faz, /em você/);
  assert.match(alertasDe({ top: 2 }, 'adc')[0].respostas[0].txt, /suporte/);
  assert.match(alertasDe({ mid: 3 }, 'adc')[0].respostas[0].txt, /item3140/);
  assert.equal(alertasDe({ mid: 3 }, 'support')[0].respostas.length, 0);
  assert.equal(alertasDe({ support: 5 }, 'support')[0].respostas[0].item, 3222);
  assert.deepEqual(alertasDe({ top: 4 }, 'support'), []);
  assert.deepEqual(alertasDe({}, 'mid'), []);
});

test('feitiços: Fantasma pede inimigos sem mobilidade, uso real e o Flash no lugar', () => {
  const lentos = { top: 1, mid: 7, adc: 8 };
  const paresCom = (usoDaBarreira, usoDoFantasma) => [
    parUsado([4, 21], usoDaBarreira),
    parUsado([4, 6], usoDoFantasma),
  ];
  const feiticos = feiticosDaPartida(paresCom(80, 20), comp(lentos, 'adc'));
  assert.deepEqual([feiticos.trocas[0].de, feiticos.trocas[0].para], [21, 6]);
  assert.match(feiticos.trocas[0].txt, /pouca mobilidade/);
  assert.equal(feiticosDaPartida(paresCom(97, 3), comp(lentos, 'adc')).trocas.length, 0); // abaixo do piso de 4%
  assert.equal(
    feiticosDaPartida([parUsado([4, 21], 80), parUsado([6, 7], 20)], comp(lentos, 'adc')).trocas.length,
    0,
  ); // eles trocam o Flash, não a Barreira
  assert.ok(
    !feiticosDaPartida(paresCom(80, 20), comp({ top: 1, mid: 2, adc: 3 }, 'adc')).trocas.some(
      troca => troca.para === 6,
    ),
  ); // eles têm mobilidade
  assert.ok(!feiticosDaPartida(paresCom(80, 20), comp({ mid: 7 }, 'adc')).trocas.length); // comp ainda incompleta
  assert.equal(
    feiticosDaPartida(paresCom(80, 20), comp(lentos)).trocas.filter(troca => troca.para === 6).length,
    0,
  ); // suporte fica de fora
  assert.equal(
    feiticosDaPartida([parUsado([4, 11], 80), parUsado([6, 11], 20)], comp(lentos, 'jungle')).trocas.length,
    0,
  );
  assert.equal(feiticosDaPartida([parUsado([4, 6], 9)], comp(lentos, 'adc')).notas[0].id, 6);
});

const catalogo = { 50: ['armadura'], 51: ['mr'], 52: ['armadura'], 53: ['penetracao'], 54: ['cortacura'] };
const usado = (id, nome) => ({ id, nome, uso: 0.1, play: 100 });
const usados = [usado(50, 'Armadura A'), usado(51, 'Capa M'), usado(52, 'Armadura B'), usado(53, 'Fura F')];
const cenariosContra = (inimigos, extras = {}, rota = 'support') =>
  cenarios(comp(inimigos, rota), {
    eu: CAMPEOES[1],
    usados,
    partida: [],
    itens: catalogo,
    botas: [],
    dicas: [],
    alertas: [],
    ...extras,
  });
test('cenários: planos só com inimigos, de 2 a 4, citando item que existe', () => {
  assert.deepEqual(cenariosContra({}), []);
  const planos = cenariosContra({ mid: 2, support: 4, adc: 8, top: 7, jungle: 3 });
  assert.equal(planos.length, 4);
  assert.match(planos[0].se, /^(Zed|Samira) sair na frente$/);
  assert.match(planos[0].faca, /Inclua Armadura A\./);
  for (const rota of ['top', 'jungle', 'mid', 'adc', 'support']) {
    for (const inimigos of [{ mid: 2 }, { support: 4 }, { top: 1 }]) {
      const quantos = cenariosContra(inimigos, {}, rota).length;
      assert.ok(quantos === 0 || (quantos >= 2 && quantos <= 4), rota);
    }
  }
  const nomes = cenariosContra({ mid: 2, support: 4, adc: 8 })
    .map(cenario => cenario.faca)
    .join(' ')
    .match(/(Inclua|Antecipe) [^.]+/g);
  assert.ok(nomes.every(nome => usados.some(item => nome.endsWith(item.nome))));
});
test('cenários: não repete item das dicas nem o primeiro da build; o que já está na build é antecipado', () => {
  const zed = extras => cenariosContra({ mid: 2, adc: 8 }, extras)[0].faca;
  assert.match(zed({ dicas: [{ txt: 'Compre Armadura A cedo.' }] }), /Inclua Armadura B/);
  assert.match(zed({ partida: [{ id: 50 }, { id: 52 }] }), /Antecipe Armadura B/);
  assert.doesNotMatch(zed({ usados: [] }), /Inclua|Antecipe/);
});
test('cenários: dano mágico pesa; sem item do campeão, vale a bota que ele usa', () => {
  const campeoes = {
    1: campeao(1, 'Zed', { tags: ['Assassin'], poder: 3 }),
    2: campeao(2, 'Syndra', { dano: 'kMagic', poder: 3 }),
    3: campeao(3, 'Lux', { dano: 'kMagic', poder: 3 }),
  };
  const compMagica = lerComp({}, { mid: 1, top: 2, support: 3 }, campeoes, 'adc');
  const cenarioMagico = extras =>
    cenarios(compMagica, {
      eu: campeoes[1],
      usados,
      partida: [],
      itens: catalogo,
      botas: [],
      ...extras,
    }).find(cenario => /mágico/.test(cenario.se));
  assert.match(cenarioMagico({}).se, /Syndra e Lux/);
  assert.match(cenarioMagico({}).faca, /Inclua Capa M/);
  const bota = { id: 3111, nome: 'Passos', recomendada: false };
  assert.match(cenarioMagico({ usados: [], botas: [bota] }).faca, /Troque a bota por Passos/);
  assert.equal(cenarioMagico({ usados: [], botas: [{ ...bota, recomendada: true }] }), undefined); // já é a bota recomendada
});
test('alertas antes de escolher: valem sem campeão meu e dizem a condição do item de mago', () => {
  const campeoes = { 1: campeao(1, 'Karthus', { dano: 'kMagic' }), 2: campeao(2, 'Jinx') };
  const respostasPara = meuCampeao =>
    alertas(lerComp({}, { adc: 1 }, campeoes, 'adc'), {
      eu: meuCampeao,
      nomeItem: id => 'item' + id,
      nomeFeitico: id => 'feitico' + id,
    })[0]
      .respostas.map(resposta => resposta.txt)
      .join();
  assert.match(respostasPara(null), /item3157 ganha valor se você for de mago/);
  assert.doesNotMatch(respostasPara(campeoes[2]), /item3157/);
  assert.match(respostasPara(campeoes[1]), /item3157 ganha valor$/);
});
