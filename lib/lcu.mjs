// API local do cliente do LoL. Só lê o necessário. Escreve quatro coisas, cada uma só quando a pessoa clica:
// a página de runas, os feitiços dela na seleção, o conjunto de itens (conjunto.mjs) e o aceite da partida encontrada.
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { PARTIDA_ENCONTRADA, SELECAO } from './fases.mjs';

export const PREFIXO = 'Dicas: ';
const PREFIXOS_NOSSOS = [PREFIXO, 'Suporte: ']; // o segundo é das versões antigas
const CLIENTE_FECHADO = 'cliente do LoL fechado';
const FORMATO_ESTRANHO = 'O cliente respondeu num formato que não conheço.';

// ---------- Conexão

// O instalador da Riot anota onde o LoL foi instalado; os caminhos comuns ficam de reserva.
const ANOTACAO_DA_RIOT = path.join(
  process.env.ProgramData ?? 'C:/ProgramData',
  'Riot Games/Metadata/league_of_legends.live/league_of_legends.live.product_settings.yaml',
);

export const pastaInstalada = yaml =>
  /^product_install_full_path:\s*"?([^"\r\n]+)"?/m.exec(yaml)?.[1].trim() ?? null;

function lerSeExistir(arquivo) {
  try {
    return fs.readFileSync(arquivo, 'utf8');
  } catch {
    return null;
  }
}

// O lockfile existe só com o cliente aberto e traz a porta e a senha da API dele.
function lerLockfile() {
  const pastas = [
    process.env.LOL_DIR,
    pastaInstalada(lerSeExistir(ANOTACAO_DA_RIOT) ?? ''),
    'C:/Riot Games/League of Legends',
    'D:/Riot Games/League of Legends',
  ].filter(Boolean);
  for (const pasta of pastas) {
    const conteudo = lerSeExistir(path.join(pasta, 'lockfile'));
    if (conteudo === null) continue;
    const [, , porta, senha] = conteudo.split(':');
    return { porta, senha };
  }
  return null;
}

function lerJsonDaResposta(texto) {
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

export function pedir(rota, metodo = 'GET', corpo, limiteMs = 4000) {
  const acesso = lerLockfile();
  if (!acesso) return Promise.reject(new Error(CLIENTE_FECHADO));
  const dados = corpo === undefined ? null : JSON.stringify(corpo);
  const cabecalhosDoCorpo = dados && {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(dados),
  };
  const opcoes = {
    host: '127.0.0.1',
    port: acesso.porta,
    path: rota,
    method: metodo,
    timeout: limiteMs,
    rejectUnauthorized: false, // certificado próprio do cliente, só em 127.0.0.1
    headers: {
      Authorization: 'Basic ' + Buffer.from(`riot:${acesso.senha}`).toString('base64'),
      ...cabecalhosDoCorpo,
    },
  };

  return new Promise((resolver, rejeitar) => {
    const requisicao = https.request(opcoes, resposta => {
      let texto = '';
      resposta.setEncoding('utf8');
      resposta.on('data', pedaco => (texto += pedaco));
      resposta.on('end', () => {
        const status = resposta.statusCode;
        const conteudo = lerJsonDaResposta(texto);
        if (status < 300) resolver(conteudo);
        else {
          rejeitar(Object.assign(new Error(conteudo?.message || `cliente respondeu ${status}`), { status }));
        }
      });
    });
    requisicao.on('timeout', () => requisicao.destroy(new Error('cliente nao respondeu')));
    requisicao.on('error', erro =>
      rejeitar(erro.code === 'ECONNREFUSED' ? new Error(CLIENTE_FECHADO) : erro),
    );
    requisicao.end(dados ?? undefined);
  });
}

// ---------- Leitura

export const lerFase = (requisitar = pedir) => requisitar('/lol-gameflow/v1/gameflow-phase');
export const lerIdioma = async () => (await pedir('/riotclient/region-locale')).locale;

export async function lerPerfil() {
  const [maestrias, campeoes] = await Promise.all([
    pedir('/lol-champion-mastery/v1/local-player/champion-mastery'),
    pedir('/lol-champions/v1/owned-champions-minimal'),
  ]);
  return {
    maestria: Object.fromEntries(
      maestrias.map(({ championId, championPoints }) => [championId, championPoints]),
    ),
    disponiveis: campeoes
      .filter(campeao => campeao.ownership?.owned || campeao.freeToPlay)
      .map(campeao => campeao.id),
  };
}

const ROTA_DO_CLIENTE = { top: 'top', jungle: 'jungle', middle: 'mid', bottom: 'adc', utility: 'support' };
const idsValidos = ids => [...new Set(ids)].filter(id => id > 0);
const feiticoValido = id => (Number.isInteger(id) && id > 0 && id < 1e6 ? id : 0);

// Reduz a sessão a campeões e posições. Nomes e ids de jogador nunca saem daqui.
export function resumirSessao(sessao) {
  const { localPlayerCellId } = sessao;
  const nossoTime = sessao.myTeam ?? [];
  const timeDeles = sessao.theirTeam ?? [];
  const nossosBans = sessao.bans?.myTeamBans ?? [];
  const bansDeles = sessao.bans?.theirTeamBans ?? [];
  const acoes = (sessao.actions ?? []).flat();
  const bansFeitos = acoes.filter(acao => acao.type === 'ban' && acao.completed);
  // De quem foi cada ban, para a tela separar os dois times; o mesmo campeão pode ser banido pelos dois.
  const bansDoTime = (listados, nosso) => {
    const pelasAcoes = bansFeitos.filter(acao => acao.isAllyAction === nosso);
    return idsValidos([...listados, ...pelasAcoes.map(acao => acao.championId)]);
  };
  const celulasTravadas = new Set(
    acoes.filter(acao => acao.type === 'pick' && acao.completed).map(acao => acao.actorCellId),
  );
  const lerVaga = ({ cellId, championId, championPickIntent, assignedPosition }) => ({
    id: [championId, championPickIntent].find(id => id > 0) ?? 0,
    pos: ROTA_DO_CLIENTE[(assignedPosition ?? '').toLowerCase()] ?? null,
    travado: celulasTravadas.has(cellId),
    eu: cellId === localPlayerCellId,
  });
  // Só os feitiços do próprio jogador, na ordem das teclas D e F.
  const eu = nossoTime.find(jogador => jogador.cellId === localPlayerCellId);
  const feiticos = [eu?.spell1Id, eu?.spell2Id].map(feiticoValido);

  return {
    feiticos: feiticos.some(Boolean) ? feiticos : null,
    aliados: nossoTime.map(lerVaga),
    inimigos: timeDeles.map(lerVaga).filter(vaga => vaga.id),
    bans: idsValidos([...nossosBans, ...bansDeles, ...bansFeitos.map(acao => acao.championId)]),
    bansNossos: bansDoTime(nossosBans, true),
    bansDeles: bansDoTime(bansDeles, false),
    banindo: acoes.some(acao => acao.type === 'ban' && !acao.completed),
  };
}

export async function lerEstado() {
  try {
    const fase = await lerFase();
    if (fase === PARTIDA_ENCONTRADA) {
      return { conectado: true, fase, aceite: await lerAceite().catch(() => null) };
    }
    if (fase !== SELECAO) return { conectado: true, fase };
    return { conectado: true, fase, ...resumirSessao(await pedir('/lol-champ-select/v1/session')) };
  } catch (erro) {
    return { conectado: false, fase: null, motivo: erro.message };
  }
}

// ---------- Aceite da partida encontrada

const RESPOSTA_DO_JOGADOR = { None: 'esperando', Accepted: 'aceita', Declined: 'recusada' };

// Resposta à partida encontrada: 'esperando', 'aceita', 'recusada' ou 'acabou'. Só a do próprio jogador; quem recusou não sai daqui.
export async function lerAceite(requisitar = pedir) {
  const chamada = await requisitar('/lol-matchmaking/v1/ready-check');
  const minha = RESPOSTA_DO_JOGADOR[chamada?.playerResponse];
  if (!minha || typeof chamada.state !== 'string') throw new Error(`${FORMATO_ESTRANHO} Aceite por lá.`);
  return minha === 'esperando' && chamada.state !== 'InProgress' ? 'acabou' : minha;
}

export async function aceitarPartida(requisitar = pedir) {
  if ((await lerFase(requisitar)) !== PARTIDA_ENCONTRADA) {
    throw new Error('Esta partida não está mais esperando resposta.');
  }
  const aceite = await lerAceite(requisitar);
  if (aceite === 'recusada') throw new Error('Você já recusou esta partida no cliente.');
  if (aceite === 'acabou') throw new Error('O tempo para aceitar acabou.');
  if (aceite === 'esperando') {
    await requisitar('/lol-matchmaking/v1/ready-check/accept', 'POST').catch(erro => {
      throw new Error(`O cliente não aceitou a resposta (${erro.message}). Aceite por lá.`);
    });
  }
  return { aceite: 'aceita' };
}

// ---------- Feitiços na seleção

const CONFERENCIAS = 4;

async function lerSessaoDoJogador(requisitar) {
  const sessao = await requisitar('/lol-champ-select/v1/session');
  const estouNoTime =
    Array.isArray(sessao?.myTeam) &&
    sessao.myTeam.some(jogador => jogador.cellId === sessao.localPlayerCellId);
  if (!estouNoTime) throw new Error(`${FORMATO_ESTRANHO} Troque por lá.`);
  return resumirSessao(sessao);
}

// Feitiços do próprio jogador, só na seleção. escolher recebe [D, F] de agora e a rota do cliente e devolve o novo [D, F].
export async function usarFeiticos(escolher, requisitar = pedir, intervaloMs = 250) {
  if ((await lerFase(requisitar)) !== SELECAO) {
    throw new Error('Só dá para trocar feitiços na seleção de campeões.');
  }
  const antes = await lerSessaoDoJogador(requisitar);
  const [noD, noF] = escolher(antes.feiticos, antes.aliados.find(aliado => aliado.eu).pos);
  const jaEstao = feiticos => feiticos?.[0] === noD && feiticos[1] === noF;
  if (jaEstao(antes.feiticos)) return { feiticos: [noD, noF], ja: true };

  const escolha = { spell1Id: noD, spell2Id: noF };
  await requisitar('/lol-champ-select/v1/session/my-selection', 'PATCH', escolha).catch(erro => {
    throw new Error(`O cliente não aceitou os feitiços (${erro.message}).`);
  });
  // O cliente pode levar um instante para mostrar a troca.
  for (let conferencia = 0; conferencia < CONFERENCIAS; conferencia++) {
    const { feiticos } = await lerSessaoDoJogador(requisitar);
    if (jaEstao(feiticos)) return { feiticos: [noD, noF] };
    await esperar(intervaloMs);
  }
  throw new Error('Pedi a troca, mas o cliente não confirmou. Confira os feitiços por lá.');
}

// ---------- Página de runas

// Troca só a página criada por esta ferramenta; as páginas do jogador não são tocadas.
export async function aplicarRunas({ nome, principal, secundaria, perks }, requisitar = pedir) {
  const ehNossa = pagina =>
    pagina.isDeletable && PREFIXOS_NOSSOS.some(prefixo => pagina.name?.startsWith(prefixo));
  const nossa = (await requisitar('/lol-perks/v1/pages')).find(ehNossa);
  const conteudo = {
    name: PREFIXO + nome,
    primaryStyleId: principal,
    subStyleId: secundaria,
    selectedPerkIds: perks,
    current: true,
  };
  if (nossa) {
    await requisitar(`/lol-perks/v1/pages/${nossa.id}`, 'PUT', { ...nossa, ...conteudo });
    await requisitar('/lol-perks/v1/currentpage', 'PUT', nossa.id);
    return { acao: 'atualizada' };
  }
  const { canAddCustomPage: cabeMaisUma } = await requisitar('/lol-perks/v1/inventory');
  if (!cabeMaisUma) {
    throw new Error('Sem espaço para mais uma página de runas. Apague uma no cliente e tente de novo.');
  }
  await requisitar('/lol-perks/v1/pages', 'POST', conteudo);
  return { acao: 'criada' };
}
