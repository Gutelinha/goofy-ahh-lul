// Tela do diário, como num site de histórico: resumo em cima, metas e campeões ao lado, uma linha por partida.
import { NOME_DA_ROTA, POSICOES } from '/rotas.mjs';
import { conselhoDoFoco, tituloDoFoco } from './diario-textos.js';
import { ligarGrafico } from './diario-grafico.js';
import { painelDeCampeoes, painelDeMetas, painelDeRecentes, painelDeRotas } from './diario-paineis.js';
import { linhaDaPartida } from './diario-partida.js';
import { desenhar, estado } from './estado.js';
import { SEM_IMAGEM } from './imagens.js';
import { $, chamarApi, escapar, juntar, preencher, recolhido } from './pagina.js';

const PARTIDAS_POR_VEZ = 10;
const DEZ_MINUTOS_MS = 600_000;
const EXPLICACAO_DAS_CONTAS =
  '<p>Isolada: nenhum aliado morreu 15 s antes ou depois. Antes de objetivo: o inimigo pegou dragão, Barão ou similar até 1 min depois. As metas são sugestões deste app. Tudo fica só neste PC, em dados/diario.json.</p>';

let partidasVisiveis = PARTIDAS_POR_VEZ;
const partidasAbertas = new Set();
let lendo = false;
let coletando = false;
let ultimoResumo = '';

// ---------- Leitura

// O que muda a tela: partidas, avisos e, a cada 10 minutos, o "há 2 horas".
const resumirDiario = ({ coletando: coletandoNoServidor, erro, jogos, pendentes }) =>
  JSON.stringify([
    jogos.length,
    jogos.filter(jogo => jogo.times).length,
    erro,
    pendentes,
    coletandoNoServidor,
    Math.floor(Date.now() / DEZ_MINUTOS_MS),
  ]);

async function atualizarDiario(coletar) {
  try {
    estado.diario = await chamarApi('diario', coletar ? {} : undefined);
    coletando = false;
    const resumo = resumirDiario(estado.diario);
    if (coletar || resumo !== ultimoResumo) {
      ultimoResumo = resumo;
      desenharDiario();
    }
  } catch (erro) {
    coletando = false;
    ultimoResumo = '';
    if (!erro.rede) preencher($('diario'), `<div class="painel">${escapar(erro.message)}</div>`);
  }
}

async function consultarDiario(coletar) {
  if (lendo || !estado.base) return;
  lendo = true;
  coletando = coletar;
  if (coletar) desenharDiario();
  await atualizarDiario(coletar);
  lendo = false;
  if (estado.aba !== 'diario') desenhar();
}
export const lerDiario = () => consultarDiario(false);
export const buscarPartidasNovas = () => consultarDiario(true);

// ---------- Desenho

function cabecalho({ resumos }, filtro) {
  const comPartidas = POSICOES.filter(rota => rota === filtro || resumos[rota]);
  const abas = [...comPartidas, 'todas'].map(
    rota =>
      `<button type="button" data-filtro="${rota}" aria-pressed="${rota === filtro}">${NOME_DA_ROTA[rota] ?? 'Todas as rotas'}</button>`,
  );
  return juntar(
    `<div class="diario-cab"><h1>Diário</h1><div class="seg" role="group" aria-label="Rota">${juntar(abas)}</div>`,
    `<button type="button" class="btn" data-coletar ${coletando ? 'disabled' : ''}>${coletando ? 'Buscando…' : 'Buscar partidas novas'}</button></div>`,
  );
}

const avisos = ({ erro, pendentes }) =>
  juntar(
    erro &&
      `<p class="aviso">Não li o cliente agora (${escapar(erro)}). Mostrando o que já está guardado.</p>`,
    pendentes &&
      `<p class="aviso">${pendentes} partida(s) ainda sem detalhes no cliente. Tento de novo sozinho.</p>`,
  );

const SEM_PARTIDAS =
  '<section class="painel foco"><h2 style="margin-top:0">Nenhuma partida aqui ainda</h2><p class="fraco">Com o programa e o cliente abertos, elas entram sozinhas depois de cada jogo.</p></section>';

function painelDoFoco({ foco }, rota) {
  const titulo = foco ? tituloDoFoco(foco) : 'Manter o ritmo';
  const conselho = foco ? conselhoDoFoco(foco, rota) : 'Todas as metas cumpridas na média recente.';
  return `<section class="painel foco"><small>Foco da próxima</small><h2>${titulo}</h2><p class="fraco">${conselho}</p></section>`;
}

function listaDePartidas(jogos, mostrarRota) {
  const linhas = jogos
    .slice(0, partidasVisiveis)
    .map(jogo => linhaDaPartida(jogo, { mostrarRota, aberta: partidasAbertas.has(String(jogo.id)) }));
  const faltam = jogos.length - partidasVisiveis;
  return juntar(
    `<section class="partidas" aria-label="Partidas">${juntar(linhas)}</section>`,
    faltam > 0 &&
      `<button type="button" class="btn" data-maispartidas>Ver mais ${Math.min(PARTIDAS_POR_VEZ, faltam)}</button>`,
  );
}

export function desenharDiario() {
  const { diario, rotaDoDiario: filtro } = estado;
  if (!diario) {
    preencher($('diario'), '<p class="fraco">Lendo o diário…</p>');
    return;
  }
  const todasAsRotas = filtro === 'todas';
  const jogos = diario.jogos.filter(jogo => todasAsRotas || jogo.pos === filtro);
  const resumo = diario.resumos[filtro];
  const metas = diario.metas[filtro];
  const topo = cabecalho(diario, filtro) + avisos(diario);
  if (!resumo) {
    preencher($('diario'), topo + SEM_PARTIDAS);
    return;
  }
  preencher(
    $('diario'),
    juntar(
      topo,
      '<div class="hist"><div class="hist-lado">',
      painelDoFoco(resumo, filtro),
      painelDeMetas(resumo, metas, { comTendencia: !todasAsRotas }),
      painelDeCampeoes(jogos),
      painelDeRotas(diario.jogos),
      '</div><div class="hist-lista">',
      painelDeRecentes(jogos, metas),
      listaDePartidas(jogos, todasAsRotas),
      recolhido('contas', 'Como estas contas são feitas', EXPLICACAO_DAS_CONTAS, 'painel ler'),
      '</div></div>',
    ),
  );
}

// ---------- Ações

export function filtrarDiario(rota) {
  estado.rotaDoDiario = rota;
  partidasVisiveis = PARTIDAS_POR_VEZ;
  desenharDiario();
}
export function verMaisPartidas() {
  partidasVisiveis += PARTIDAS_POR_VEZ;
  desenharDiario();
}
export function alternarDetalhe(idDaPartida) {
  if (!partidasAbertas.delete(idDaPartida)) partidasAbertas.add(idDaPartida);
  desenharDiario();
}

export function ligarDiario() {
  // Item ou feitiço que saiu do jogo não tem mais imagem neste patch: fica o quadrado vazio.
  $('diario').addEventListener(
    'error',
    ({ target }) => {
      if (target.tagName === 'IMG') target.outerHTML = SEM_IMAGEM;
    },
    true,
  );
  ligarGrafico($('diario'));
}
