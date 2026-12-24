// Diario pos-jogo: le o historico do proprio cliente e guarda so numeros, sem nome de ninguem.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pedir } from './lcu.mjs';

const ARQUIVO = path.join(import.meta.dirname, '..', 'dados', 'diario.json');
export const FILAS = { 420: 'Solo', 440: 'Flex', 400: 'Normal', 430: 'Normal', 480: 'Normal', 490: 'Normal' };
// Nas rotas solo e normal morrer sem aliado perto; suporte morre mais por funcao.
const BASE = { mortes: 6, cedo: 2, isoladas: 2, objetivo: 1 };
export const METAS = { top: { ...BASE, isoladas: 3 }, jungle: BASE, mid: { ...BASE, isoladas: 3 }, adc: BASE, support: { ...BASE, mortes: 7 }, todas: { ...BASE, mortes: 7 } };
const POS = ['top', 'jungle', 'mid', 'adc', 'support'];
const CEDO = 14 * 60, media = l => l.reduce((s, x) => s + x, 0) / l.length;

const itemDeSuporte = p => [0, 1, 2, 3, 4, 5, 6].some(i => p.stats['item' + i] >= 3865 && p.stats['item' + i] <= 3877);

export function resumirPartida(d, linhaDoTempo, puuid) {
  const pid = d.participantIdentities.find(p => p.player?.puuid === puuid)?.participantId;
  const eu = d.participants.find(p => p.participantId === pid);
  if (!eu) return null;
  const time = id => d.participants.find(p => p.participantId === id)?.teamId;
  const ev = linhaDoTempo.frames.flatMap(f => f.events ?? []);
  const mortes = ev.filter(e => e.type === 'CHAMPION_KILL'), objetivos = ev.filter(e => e.type === 'ELITE_MONSTER_KILL');
  // Suporte e quem tem o item de suporte; nas outras rotas vale a ordem do cliente (topo, selva, meio, atirador, suporte).
  const pos = p => itemDeSuporte(p) ? 'support' : POS[(p.participantId - 1) % 5];
  const rival = d.participants.find(p => p.teamId !== eu.teamId && pos(p) === pos(eu));
  const ficha = p => {
    const s = p.stats, abates = d.participants.filter(q => q.teamId === p.teamId).reduce((t, q) => t + q.stats.kills, 0);
    return { c: p.championId, k: s.kills, d: s.deaths, a: s.assists, kp: abates ? (s.kills + s.assists) / abates : null,
      visao: s.visionScore, pinks: s.visionWardsBoughtInGame,
      mortes: mortes.filter(e => e.victimId === p.participantId).map(e => ({ s: Math.round(e.timestamp / 1000),
        isolada: !mortes.some(o => o !== e && time(o.victimId) === p.teamId && Math.abs(o.timestamp - e.timestamp) <= 15000),
        objetivo: objetivos.some(o => o.timestamp > e.timestamp && o.timestamp - e.timestamp < 60000 && time(o.killerId) && time(o.killerId) !== p.teamId) })) };
  };
  // O resto da ficha do proprio jogador e os campeoes dos dois times, como na lista de partidas de um site de historico. Sem nomes.
  const s = eu.stats, extra = { nivel: s.champLevel, itens: [0, 1, 2, 3, 4, 5, 6].map(i => s['item' + i] ?? 0), feiticos: [eu.spell1Id, eu.spell2Id], runas: [s.perk0 ?? 0, s.perkSubStyle ?? 0],
    cs: (s.totalMinionsKilled ?? 0) + (s.neutralMinionsKilled ?? 0), ouro: s.goldEarned ?? 0, dano: s.totalDamageDealtToChampions ?? 0 };
  const campeoes = nosso => d.participants.filter(p => (p.teamId === eu.teamId) === nosso).map(p => p.championId);
  return { id: d.gameId, data: d.gameCreation, dur: d.gameDuration, fila: d.queueId, venceu: !!eu.stats.win, pos: pos(eu), eu: { ...ficha(eu), ...extra }, rival: rival ? ficha(rival) : null, times: [campeoes(true), campeoes(false)] };
}

export const contar = f => ({ mortes: f.d, cedo: f.mortes.filter(m => m.s < CEDO).length, isoladas: f.mortes.filter(m => m.isolada).length, objetivo: f.mortes.filter(m => m.objetivo).length });

// Compara as ultimas partidas com as anteriores e so fala em mudanca quando ela passa da oscilacao normal.
export function resumo(jogos, metas = METAS.support) {
  const l = jogos.toSorted((a, b) => b.data - a.data), n = l.length >= 20 ? 10 : 5;
  if (!l.length) return null;
  const agora = l.slice(0, n).map(j => contar(j.eu)), antes = l.slice(n, 2 * n).map(j => contar(j.eu)), rivais = l.slice(0, n).filter(j => j.rival).map(j => contar(j.rival));
  const variancia = v => { const m = media(v); return v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1); };
  const metricas = {};
  for (const k of Object.keys(metas)) {
    const a = agora.map(x => x[k]), b = antes.map(x => x[k]);
    const m = { valor: media(a), meta: metas[k], rival: rivais.length ? media(rivais.map(x => x[k])) : null, antes: null, tendencia: null };
    if (b.length === n) {
      const dif = media(a) - media(b), erro = Math.sqrt(variancia(a) / n + variancia(b) / n);
      m.antes = media(b); m.tendencia = Math.abs(dif) < 0.5 || Math.abs(dif) < 2 * erro ? 'estavel' : dif < 0 ? 'melhorou' : 'piorou';
    }
    metricas[k] = m;
  }
  const [pior, m] = Object.entries(metricas).filter(([k]) => k !== 'mortes').sort((a, b) => b[1].valor / b[1].meta - a[1].valor / a[1].meta)[0];
  return { jogos: l.length, janela: agora.length, vitorias: l.slice(0, n).filter(j => j.venceu).length, metricas, foco: m.valor > m.meta ? pior : metricas.mortes.valor > metas.mortes ? 'mortes' : null,
    metaMortes: l.slice(0, n).filter(j => j.eu.d <= metas.mortes).length };
}

async function abrir() {
  let t; try { t = await fs.readFile(ARQUIVO, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return { v: 1, conta: null, jogos: {} }; throw e; }
  try { return JSON.parse(t); } catch { throw new Error('dados/diario.json está danificado; não vou gravar por cima dele'); }
}
async function salvar(d) {
  await fs.mkdir(path.dirname(ARQUIVO), { recursive: true });
  await fs.writeFile(ARQUIVO + '.tmp', JSON.stringify(d)); await fs.rename(ARQUIVO + '.tmp', ARQUIVO);
}

const st = { em: null, pendentes: 0, erro: null };
let rodando = null;
export const coletar = () => rodando ??= (async () => {
  let novos = 0, mudou = false;
  try {
    const dados = await abrir(), { puuid } = await pedir('/lol-summoner/v1/current-summoner');
    const conta = createHash('sha256').update(puuid).digest('hex').slice(0, 12);
    const l = (await pedir('/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=19', 'GET', undefined, 15000)).games.games;
    // Partidas guardadas ate a 1.5 nao tinham itens nem times: sao completadas enquanto ainda estao no historico do cliente.
    const guardada = g => dados.jogos[`${conta}:${g.gameId}`], falta = l.filter(g => FILAS[g.queueId] && g.gameDuration >= 300 && !guardada(g)?.times);
    st.pendentes = 0;
    for (const g of falta) {
      try {
        const d = await pedir('/lol-match-history/v1/games/' + g.gameId, 'GET', undefined, 15000);
        const r = resumirPartida(d, await pedir('/lol-match-history/v1/game-timelines/' + g.gameId, 'GET', undefined, 15000), puuid);
        if (r) { if (!guardada(g)) novos++; dados.jogos[`${conta}:${g.gameId}`] = r; mudou = true; }
      } catch { if (!guardada(g)) st.pendentes++; } // sem os detalhes nao grava pela metade: tenta na proxima
    }
    if (mudou || dados.conta !== conta) { dados.conta = conta; await salvar(dados); }
    st.em = Date.now(); st.erro = null;
  } catch (e) { st.erro = e.message; }
  finally { rodando = null; }
  return novos;
})();

export async function ver() {
  const d = await abrir(), jogos = Object.entries(d.jogos).filter(([k]) => k.startsWith(d.conta + ':')).map(([, j]) => j).sort((a, b) => b.data - a.data);
  return { jogos: jogos.map(j => ({ ...j, filaNome: FILAS[j.fila], conta: contar(j.eu) })), resumos: Object.fromEntries([...POS.map(p => [p, resumo(jogos.filter(j => j.pos === p), METAS[p])]), ['todas', resumo(jogos, METAS.todas)]]), metas: METAS, ...st, coletando: !!rodando };
}

export async function rotaMaisJogada() {
  const n = {};
  try { for (const j of (await ver()).jogos) n[j.pos] = (n[j.pos] ?? 0) + 1; } catch { }
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

// Coleta ao abrir, logo que uma partida termina (o historico demora um pouco) e a cada 15 min.
export function vigiar() {
  let emJogo = false, tentativas = 0, ultima = 0;
  const passo = async () => {
    let fase; try { fase = await pedir('/lol-gameflow/v1/gameflow-phase'); } catch { return; }
    if (['ChampSelect', 'GameStart', 'InProgress', 'Reconnect'].includes(fase)) { emJogo ||= fase !== 'ChampSelect'; return; }
    if (emJogo) { emJogo = false; tentativas = 8; }
    if (!tentativas && Date.now() - ultima < 900e3) return;
    ultima = Date.now();
    const novos = await coletar();
    tentativas = novos ? 0 : Math.max(0, tentativas - 1);
  };
  passo(); return setInterval(passo, 30e3);
}
