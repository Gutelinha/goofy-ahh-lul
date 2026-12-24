// Leitura das partidas jogadas: resumo de cada uma, contas e tendências. Funções puras.
// Os campos curtos da ficha (c, k, d, a, kp, cs) são o formato gravado em dados/diario.json: campeão, abates, mortes,
// assistências, participação nos abates e tropas.
import { media, somar } from './estatistica.mjs';
import { POSICOES } from './rotas.mjs';

// Nas rotas solo é normal morrer sem aliado perto; suporte morre mais por função.
const META_PADRAO = { mortes: 6, cedo: 2, isoladas: 2, objetivo: 1 };
export const METAS = {
  top: { ...META_PADRAO, isoladas: 3 },
  jungle: META_PADRAO,
  mid: { ...META_PADRAO, isoladas: 3 },
  adc: META_PADRAO,
  support: { ...META_PADRAO, mortes: 7 },
  todas: { ...META_PADRAO, mortes: 7 },
};

const FIM_DO_COMECO_S = 14 * 60;
const JUNTOS_MS = 15_000; // mortes de aliados tão próximas assim contam como luta em grupo
const ANTES_DO_OBJETIVO_MS = 60_000;
const ESPACOS_DE_ITEM = [0, 1, 2, 3, 4, 5, 6];

const itensDe = ({ stats }) => ESPACOS_DE_ITEM.map(espaco => stats[`item${espaco}`] ?? 0);
const temItemDeSuporte = participante => itensDe(participante).some(id => id >= 3865 && id <= 3877);
// Suporte é quem tem o item de suporte; nas outras rotas vale a ordem do cliente (topo, selva, meio, atirador, suporte).
const rotaDe = participante =>
  temItemDeSuporte(participante) ? 'support' : POSICOES[(participante.participantId - 1) % 5];

// Uma morte: em que segundo, se foi longe do time e se custou um objetivo logo depois.
function lerMorte(morte, vitima, { mortes, objetivos, timeDe }) {
  const morreuComAliado = mortes.some(
    outra =>
      outra !== morte &&
      timeDe(outra.victimId) === vitima.teamId &&
      Math.abs(outra.timestamp - morte.timestamp) <= JUNTOS_MS,
  );
  const custouObjetivo = objetivos.some(({ timestamp, killerId }) => {
    const depois = timestamp - morte.timestamp;
    const timeQueFez = timeDe(killerId);
    return depois > 0 && depois < ANTES_DO_OBJETIVO_MS && timeQueFez && timeQueFez !== vitima.teamId;
  });
  return { s: Math.round(morte.timestamp / 1000), isolada: !morreuComAliado, objetivo: custouObjetivo };
}

function montarFicha(participante, participantes, eventos) {
  const { kills, deaths, assists, visionScore, visionWardsBoughtInGame } = participante.stats;
  const doTime = participantes.filter(outro => outro.teamId === participante.teamId);
  const abatesDoTime = somar(doTime, aliado => aliado.stats.kills);
  return {
    c: participante.championId,
    k: kills,
    d: deaths,
    a: assists,
    kp: abatesDoTime ? (kills + assists) / abatesDoTime : null,
    visao: visionScore,
    pinks: visionWardsBoughtInGame,
    mortes: eventos.mortes
      .filter(morte => morte.victimId === participante.participantId)
      .map(morte => lerMorte(morte, participante, eventos)),
  };
}

// O resto da ficha do próprio jogador, como na lista de partidas de um site de histórico.
function montarDetalhes(participante) {
  const { stats, spell1Id, spell2Id } = participante;
  return {
    nivel: stats.champLevel,
    itens: itensDe(participante),
    feiticos: [spell1Id, spell2Id],
    runas: [stats.perk0 ?? 0, stats.perkSubStyle ?? 0],
    cs: (stats.totalMinionsKilled ?? 0) + (stats.neutralMinionsKilled ?? 0),
    ouro: stats.goldEarned ?? 0,
    dano: stats.totalDamageDealtToChampions ?? 0,
  };
}

// Só números saem daqui: nenhum nome ou id de jogador.
export function resumirPartida(partida, linhaDoTempo, puuid) {
  const { participants: participantes, participantIdentities: identidades } = partida;
  const meuId = identidades.find(identidade => identidade.player?.puuid === puuid)?.participantId;
  const eu = participantes.find(participante => participante.participantId === meuId);
  if (!eu) return null;

  const acontecimentos = linhaDoTempo.frames.flatMap(quadro => quadro.events ?? []);
  const eventos = {
    mortes: acontecimentos.filter(evento => evento.type === 'CHAMPION_KILL'),
    objetivos: acontecimentos.filter(evento => evento.type === 'ELITE_MONSTER_KILL'),
    timeDe: id => participantes.find(participante => participante.participantId === id)?.teamId,
  };
  const minhaRota = rotaDe(eu);
  const rival = participantes.find(outro => outro.teamId !== eu.teamId && rotaDe(outro) === minhaRota);
  const campeoesDo = nosso =>
    participantes.filter(outro => (outro.teamId === eu.teamId) === nosso).map(outro => outro.championId);

  return {
    id: partida.gameId,
    data: partida.gameCreation,
    dur: partida.gameDuration,
    fila: partida.queueId,
    venceu: !!eu.stats.win,
    pos: minhaRota,
    eu: { ...montarFicha(eu, participantes, eventos), ...montarDetalhes(eu) },
    rival: rival ? montarFicha(rival, participantes, eventos) : null,
    times: [campeoesDo(true), campeoesDo(false)],
  };
}

export function contar({ d: total, mortes }) {
  return {
    mortes: total,
    cedo: mortes.filter(morte => morte.s < FIM_DO_COMECO_S).length,
    isoladas: mortes.filter(morte => morte.isolada).length,
    objetivo: mortes.filter(morte => morte.objetivo).length,
  };
}

function varianciaDe(valores) {
  const centro = media(valores);
  return somar(valores, valor => (valor - centro) ** 2) / (valores.length - 1);
}

// Só fala em mudança quando ela passa da oscilação normal.
function lerTendencia(agora, antes) {
  const diferenca = media(agora) - media(antes);
  const erro = Math.sqrt(varianciaDe(agora) / agora.length + varianciaDe(antes) / antes.length);
  if (Math.abs(diferenca) < 0.5 || Math.abs(diferenca) < 2 * erro) return 'estavel';
  return diferenca < 0 ? 'melhorou' : 'piorou';
}

// O que mais passa da meta; com o resto em dia, o total de mortes.
function escolherFoco(metricas) {
  const { mortes, ...especificas } = metricas;
  const [[pior, { valor, meta }]] = Object.entries(especificas).sort(
    ([, a], [, b]) => b.valor / b.meta - a.valor / a.meta,
  );
  if (valor > meta) return pior;
  return mortes.valor > mortes.meta ? 'mortes' : null;
}

// Compara as últimas partidas com as anteriores.
export function resumo(jogos, metas = METAS.support) {
  if (!jogos.length) return null;
  const doMaisNovo = jogos.toSorted((a, b) => b.data - a.data);
  const janela = jogos.length >= 20 ? 10 : 5;
  const recentes = doMaisNovo.slice(0, janela);
  const agora = recentes.map(jogo => contar(jogo.eu));
  const antes = doMaisNovo.slice(janela, 2 * janela).map(jogo => contar(jogo.eu));
  const rivais = recentes.filter(jogo => jogo.rival).map(jogo => contar(jogo.rival));

  const medir = (nome, meta) => {
    const valores = contagens => contagens.map(contagem => contagem[nome]);
    const daParaComparar = antes.length === janela;
    return {
      valor: media(valores(agora)),
      meta,
      rival: rivais.length ? media(valores(rivais)) : null,
      antes: daParaComparar ? media(valores(antes)) : null,
      tendencia: daParaComparar ? lerTendencia(valores(agora), valores(antes)) : null,
    };
  };
  const metricas = Object.fromEntries(Object.entries(metas).map(([nome, meta]) => [nome, medir(nome, meta)]));
  return {
    jogos: jogos.length,
    janela: recentes.length,
    vitorias: recentes.filter(jogo => jogo.venceu).length,
    metricas,
    foco: escolherFoco(metricas),
    metaMortes: recentes.filter(jogo => jogo.eu.d <= metas.mortes).length,
  };
}
