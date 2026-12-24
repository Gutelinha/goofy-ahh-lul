// Diário pós-jogo: lê o histórico do próprio cliente e guarda só números, sem nome de ninguém.
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { gravarJson } from './arquivos.mjs';
import { EM_JOGO, SELECAO } from './fases.mjs';
import { lerFase, pedir } from './lcu.mjs';
import { contar, METAS, resumirPartida, resumo } from './partidas.mjs';
import { POSICOES } from './rotas.mjs';

const ARQUIVO = path.join(import.meta.dirname, '..', 'dados', 'diario.json');
const FILAS = { 420: 'Solo', 440: 'Flex', 400: 'Normal', 430: 'Normal', 480: 'Normal', 490: 'Normal' };
const DURACAO_MINIMA_S = 300;
const ESPERA_DO_HISTORICO_MS = 15_000;
const INTERVALO_DE_COLETA_MS = 15 * 60_000;
const INTERVALO_DE_VIGIA_MS = 30_000;
const TENTATIVAS_POS_JOGO = 8; // o histórico demora um pouco a mostrar a partida que acabou

async function abrir() {
  let texto;
  try {
    texto = await fs.readFile(ARQUIVO, 'utf8');
  } catch (erro) {
    if (erro.code === 'ENOENT') return { v: 1, conta: null, jogos: {} };
    throw erro;
  }
  try {
    return JSON.parse(texto);
  } catch {
    throw new Error('dados/diario.json está danificado; não vou gravar por cima dele');
  }
}

const lerHistorico = caminho =>
  pedir(`/lol-match-history/v1/${caminho}`, 'GET', undefined, ESPERA_DO_HISTORICO_MS);

async function baixarPartida(id, puuid) {
  const partida = await lerHistorico(`games/${id}`);
  const linhaDoTempo = await lerHistorico(`game-timelines/${id}`);
  return resumirPartida(partida, linhaDoTempo, puuid);
}

const situacao = { em: null, pendentes: 0, erro: null };

// Partidas guardadas até a 1.5 não tinham itens nem times: são completadas enquanto ainda estão no histórico do cliente.
const faltaGuardar = ({ gameDuration, queueId }, guardada) =>
  !!FILAS[queueId] && gameDuration >= DURACAO_MINIMA_S && !guardada?.times;

// Põe no diário o que o histórico do cliente tem de novo. Sem os detalhes não guarda pela metade: tenta na próxima.
async function completarDiario(jogos, puuid, conta) {
  const contagem = { guardadas: 0, novas: 0, pendentes: 0 };
  const { games: historico } = await lerHistorico(
    'products/lol/current-summoner/matches?begIndex=0&endIndex=19',
  );
  for (const { gameId, ...jogo } of historico.games) {
    const chave = `${conta}:${gameId}`;
    if (!faltaGuardar(jogo, jogos[chave])) continue;
    const ehNova = !jogos[chave];
    const partida = await baixarPartida(gameId, puuid).catch(() => {
      if (ehNova) contagem.pendentes++;
      return null;
    });
    if (!partida) continue;
    jogos[chave] = partida;
    contagem.guardadas++;
    if (ehNova) contagem.novas++;
  }
  return contagem;
}

// Devolve quantas partidas novas entraram.
async function coletarAgora() {
  try {
    const diario = await abrir();
    const { puuid } = await pedir('/lol-summoner/v1/current-summoner');
    const conta = createHash('sha256').update(puuid).digest('hex').slice(0, 12);
    const { guardadas, novas, pendentes } = await completarDiario(diario.jogos, puuid, conta);
    situacao.pendentes = pendentes;
    if (guardadas || diario.conta !== conta) await gravarJson(ARQUIVO, { ...diario, conta });
    situacao.em = Date.now();
    situacao.erro = null;
    return novas;
  } catch (erro) {
    situacao.erro = erro.message;
    return 0;
  }
}

let coletaEmAndamento = null;
export function coletar() {
  coletaEmAndamento ??= coletarAgora().finally(() => {
    coletaEmAndamento = null;
  });
  return coletaEmAndamento;
}

export async function ver() {
  const diario = await abrir();
  const jogos = Object.entries(diario.jogos)
    .filter(([chave]) => chave.startsWith(`${diario.conta}:`))
    .map(([, jogo]) => jogo)
    .sort((a, b) => b.data - a.data);
  const resumoDaRota = rota => [
    rota,
    resumo(
      jogos.filter(jogo => jogo.pos === rota),
      METAS[rota],
    ),
  ];
  return {
    jogos: jogos.map(jogo => ({ ...jogo, filaNome: FILAS[jogo.fila], conta: contar(jogo.eu) })),
    resumos: Object.fromEntries([...POSICOES.map(resumoDaRota), ['todas', resumo(jogos, METAS.todas)]]),
    metas: METAS,
    ...situacao,
    coletando: !!coletaEmAndamento,
  };
}

export async function coletarEVer() {
  await coletar();
  return ver();
}

export async function rotaMaisJogada() {
  try {
    const { jogos } = await ver();
    const porRota = Object.entries(Object.groupBy(jogos, jogo => jogo.pos));
    const [maisJogada] = porRota.sort(([, a], [, b]) => b.length - a.length);
    return maisJogada?.[0] ?? null;
  } catch {
    return null;
  }
}

// Coleta ao abrir, logo que uma partida termina e a cada 15 min.
export function vigiar() {
  let emJogo = false;
  let tentativas = 0;
  let ultimaColeta = 0;
  const conferir = async () => {
    const fase = await lerFase().catch(() => null);
    if (fase === null || fase === SELECAO) return;
    if (EM_JOGO.includes(fase)) {
      emJogo = true;
      return;
    }
    if (emJogo) {
      emJogo = false;
      tentativas = TENTATIVAS_POS_JOGO;
    }
    if (!tentativas && Date.now() - ultimaColeta < INTERVALO_DE_COLETA_MS) return;
    ultimaColeta = Date.now();
    const novas = await coletar();
    tentativas = novas ? 0 : Math.max(0, tentativas - 1);
  };
  conferir();
  return setInterval(conferir, INTERVALO_DE_VIGIA_MS);
}
