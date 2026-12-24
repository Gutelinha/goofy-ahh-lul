import assert from 'node:assert/strict';
import test from 'node:test';
import { contar, METAS, resumirPartida, resumo } from '../lib/partidas.mjs';

const participante = (id, item = 0, numeros = {}) => ({
  participantId: id,
  teamId: id <= 5 ? 100 : 200,
  championId: id * 10,
  stats: {
    kills: 1,
    deaths: 0,
    assists: 1,
    win: id <= 5,
    visionScore: 9,
    visionWardsBoughtInGame: 1,
    item0: item,
    ...numeros,
  },
});
const morte = (minuto, vitima) => ({ type: 'CHAMPION_KILL', timestamp: minuto * 60000, victimId: vitima });
const ITEM_DE_SUPORTE = { 5: 3869, 7: 3870 }; // participante -> item
const partida = {
  gameId: 1,
  gameCreation: 5,
  gameDuration: 1800,
  queueId: 440,
  participantIdentities: [{ participantId: 5, player: { puuid: 'EU', gameName: 'Segredo' } }],
  participants: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(id =>
    participante(id, ITEM_DE_SUPORTE[id], id === 5 ? { deaths: 4 } : {}),
  ),
};
const eventos = [
  morte(3, 5),
  morte(13.9, 5),
  morte(14, 1),
  morte(20, 5),
  { type: 'ELITE_MONSTER_KILL', timestamp: 20.5 * 60000, killerId: 7 },
  morte(25, 5),
  { type: 'ELITE_MONSTER_KILL', timestamp: 25.5 * 60000, killerId: 2 },
];

test('classifica mortes e acha o rival pelo item de suporte', () => {
  const resumida = resumirPartida(partida, { frames: [{ events: eventos }, {}] }, 'EU');
  assert.equal(resumida.pos, 'support');
  assert.equal(resumida.rival.c, 70);
  assert.equal(resumida.venceu, true);
  // 13.9 e 14.0 min: 6 s de diferença, morreu junto; dragão do próprio time não conta.
  assert.deepEqual(contar(resumida.eu), { mortes: 4, cedo: 2, isoladas: 3, objetivo: 1 });
  assert.ok(!/Segredo|EU"/.test(JSON.stringify(resumida)));
  assert.equal(resumirPartida(partida, { frames: [] }, 'OUTRO'), null);
});
const jogo = (data, mortes) => ({
  data,
  venceu: false,
  eu: {
    d: mortes,
    mortes: Array.from({ length: mortes }, () => ({ s: 2000, isolada: false, objetivo: false })),
  },
  rival: null,
});
test('tendência: só aponta mudança acima da oscilação', () => {
  const tendenciaDe = (novos, velhos) =>
    resumo([
      ...velhos.map((mortes, dia) => jogo(dia, mortes)),
      ...novos.map((mortes, dia) => jogo(100 + dia, mortes)),
    ]).metricas.mortes;
  assert.equal(tendenciaDe([4, 5, 4, 5, 4], [11, 12, 10, 11, 12]).tendencia, 'melhorou');
  assert.equal(tendenciaDe([11, 12, 10, 11, 12], [4, 5, 4, 5, 4]).tendencia, 'piorou');
  assert.equal(tendenciaDe([4, 14, 6, 12, 8], [5, 15, 7, 13, 9]).tendencia, 'estavel');
  assert.equal(tendenciaDe([4, 5], []).tendencia, null);
  assert.equal(resumo([]), null);
});
test('foco: aponta o maior desvio da meta e some quando tudo está na meta', () => {
  const jogoCom = mortes => ({
    data: 1,
    venceu: true,
    rival: null,
    eu: { d: mortes.length, mortes },
  });
  assert.equal(resumo([jogoCom(Array(4).fill({ s: 60, isolada: false, objetivo: false }))]).foco, 'cedo');
  assert.equal(resumo([jogoCom([])]).foco, null);
  assert.equal(resumo([jogoCom(Array(9).fill({ s: 2000, isolada: false, objetivo: false }))]).foco, 'mortes');
});
test('cada rota tem a sua meta e o adversário da mesma rota', () => {
  const noTopo = { ...partida, participantIdentities: [{ participantId: 1, player: { puuid: 'EU' } }] };
  const resumida = resumirPartida(noTopo, { frames: [{ events: eventos }] }, 'EU');
  assert.equal(resumida.pos, 'top');
  assert.equal(resumida.rival.c, 60);
  const jogoIsolado = {
    data: 1,
    venceu: true,
    rival: null,
    eu: { d: 3, mortes: Array(3).fill({ s: 2000, isolada: true, objetivo: false }) },
  };
  assert.equal(resumo([jogoIsolado], METAS.top).foco, null);
  assert.equal(resumo([jogoIsolado], METAS.adc).foco, 'isoladas');
});
test('guarda a ficha da partida e os dois times, só com números', () => {
  const detalhes = structuredClone(partida);
  const jogador = detalhes.participants[4];
  Object.assign(jogador, { spell1Id: 4, spell2Id: 7 });
  Object.assign(jogador.stats, {
    champLevel: 15,
    item1: 3508,
    perk0: 8010,
    perkSubStyle: 8300,
    totalMinionsKilled: 200,
    neutralMinionsKilled: 39,
    goldEarned: 13438,
    totalDamageDealtToChampions: 18178,
  });
  const { eu, rival, times } = resumirPartida(detalhes, { frames: [{ events: eventos }] }, 'EU');
  assert.deepEqual([eu.nivel, eu.cs, eu.ouro, eu.dano], [15, 239, 13438, 18178]);
  assert.deepEqual(eu.itens, [3869, 3508, 0, 0, 0, 0, 0]);
  assert.deepEqual(eu.feiticos, [4, 7]);
  assert.deepEqual(eu.runas, [8010, 8300]);
  assert.deepEqual(times, [
    [10, 20, 30, 40, 50],
    [60, 70, 80, 90, 100],
  ]);
  assert.equal(rival.itens, undefined);
});
test('os times saem com o meu primeiro também quando jogo do lado vermelho', () => {
  const doLadoVermelho = {
    ...partida,
    participantIdentities: [{ participantId: 8, player: { puuid: 'EU' } }],
  };
  assert.deepEqual(resumirPartida(doLadoVermelho, { frames: [{ events: eventos }] }, 'EU').times, [
    [60, 70, 80, 90, 100],
    [10, 20, 30, 40, 50],
  ]);
});
