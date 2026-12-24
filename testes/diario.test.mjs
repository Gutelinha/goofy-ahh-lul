import test from 'node:test';
import assert from 'node:assert/strict';
import { resumirPartida, contar, resumo, METAS } from '../lib/diario.mjs';

const part = (id, item = 0, x = {}) => ({ participantId: id, teamId: id <= 5 ? 100 : 200, championId: id * 10, stats: { kills: 1, deaths: 0, assists: 1, win: id <= 5, visionScore: 9, visionWardsBoughtInGame: 1, item0: item, ...x } });
const morte = (min, v) => ({ type: 'CHAMPION_KILL', timestamp: min * 60000, victimId: v });
const partida = { gameId: 1, gameCreation: 5, gameDuration: 1800, queueId: 440,
  participantIdentities: [{ participantId: 5, player: { puuid: 'EU', gameName: 'Segredo' } }],
  participants: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => part(i, i === 5 ? 3869 : i === 7 ? 3870 : 0, i === 5 ? { deaths: 4 } : {})) };
const ev = [morte(3, 5), morte(13.9, 5), morte(14, 1), morte(20, 5), { type: 'ELITE_MONSTER_KILL', timestamp: 20.5 * 60000, killerId: 7 }, morte(25, 5), { type: 'ELITE_MONSTER_KILL', timestamp: 25.5 * 60000, killerId: 2 }];

test('classifica mortes e acha o rival pelo item de suporte', () => {
  const r = resumirPartida(partida, { frames: [{ events: ev }, {}] }, 'EU');
  assert.equal(r.pos, 'support'); assert.equal(r.rival.c, 70); assert.equal(r.venceu, true);
  // 13.9 e 14.0 min: 6 s de diferenca, morreu junto; dragao do proprio time nao conta.
  assert.deepEqual(contar(r.eu), { mortes: 4, cedo: 2, isoladas: 3, objetivo: 1 });
  assert.ok(!/Segredo|EU"/.test(JSON.stringify(r)));
  assert.equal(resumirPartida(partida, { frames: [] }, 'OUTRO'), null);
});
const jogo = (data, d) => ({ data, venceu: false, eu: { d, mortes: Array.from({ length: d }, () => ({ s: 2000, isolada: false, objetivo: false })) }, rival: null });
test('tendencia: so aponta mudanca acima da oscilacao', () => {
  const t = (novos, velhos) => resumo([...velhos.map((d, i) => jogo(i, d)), ...novos.map((d, i) => jogo(100 + i, d))]).metricas.mortes;
  assert.equal(t([4, 5, 4, 5, 4], [11, 12, 10, 11, 12]).tendencia, 'melhorou');
  assert.equal(t([11, 12, 10, 11, 12], [4, 5, 4, 5, 4]).tendencia, 'piorou');
  assert.equal(t([4, 14, 6, 12, 8], [5, 15, 7, 13, 9]).tendencia, 'estavel');
  assert.equal(t([4, 5], []).tendencia, null); assert.equal(resumo([]), null);
});
test('foco: aponta o maior desvio da meta e some quando tudo esta na meta', () => {
  const j = (m) => ({ data: 1, venceu: true, rival: null, eu: { d: m.length, mortes: m } });
  assert.equal(resumo([j(Array(4).fill({ s: 60, isolada: false, objetivo: false }))]).foco, 'cedo');
  assert.equal(resumo([j([])]).foco, null);
  assert.equal(resumo([j(Array(9).fill({ s: 2000, isolada: false, objetivo: false }))]).foco, 'mortes');
});
test('cada rota tem a sua meta e o adversario da mesma rota', () => {
  const eu = { ...partida, participantIdentities: [{ participantId: 1, player: { puuid: 'EU' } }] }, r = resumirPartida(eu, { frames: [{ events: ev }] }, 'EU');
  assert.equal(r.pos, 'top'); assert.equal(r.rival.c, 60);
  const j = { data: 1, venceu: true, rival: null, eu: { d: 3, mortes: Array(3).fill({ s: 2000, isolada: true, objetivo: false }) } };
  assert.equal(resumo([j], METAS.top).foco, null); assert.equal(resumo([j], METAS.adc).foco, 'isoladas');
});
test('guarda a ficha da partida e os dois times, so com numeros', () => {
  const d = structuredClone(partida), p = d.participants[4];
  Object.assign(p, { spell1Id: 4, spell2Id: 7 }); Object.assign(p.stats, { champLevel: 15, item1: 3508, perk0: 8010, perkSubStyle: 8300, totalMinionsKilled: 200, neutralMinionsKilled: 39, goldEarned: 13438, totalDamageDealtToChampions: 18178 });
  const { eu, rival, times } = resumirPartida(d, { frames: [{ events: ev }] }, 'EU');
  assert.deepEqual([eu.nivel, eu.cs, eu.ouro, eu.dano], [15, 239, 13438, 18178]);
  assert.deepEqual(eu.itens, [3869, 3508, 0, 0, 0, 0, 0]); assert.deepEqual(eu.feiticos, [4, 7]); assert.deepEqual(eu.runas, [8010, 8300]);
  assert.deepEqual(times, [[10, 20, 30, 40, 50], [60, 70, 80, 90, 100]]);
  assert.equal(rival.itens, undefined);
});
test('os times saem com o meu primeiro tambem quando jogo do lado vermelho', () => {
  const d = { ...partida, participantIdentities: [{ participantId: 8, player: { puuid: 'EU' } }] };
  assert.deepEqual(resumirPartida(d, { frames: [{ events: ev }] }, 'EU').times, [[60, 70, 80, 90, 100], [10, 20, 30, 40, 50]]);
});
