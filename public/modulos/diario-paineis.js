// Os painéis do diário: metas, campeões, rotas jogadas e o resumo das partidas recentes.
import { NOME_DA_ROTA, POSICOES } from '/rotas.mjs';
import { graficoDeMortes } from './diario-grafico.js';
import { NOME_DA_METRICA, TENDENCIAS } from './diario-textos.js';
import { contagem, notaAma, umaCasa } from './formatos.js';
import { nomeDoCampeao, retrato } from './imagens.js';
import { juntar } from './pagina.js';

const PARTIDAS_RECENTES = 20;
const CAMPEOES_NO_PAINEL = 6;
const POUCAS_PARTIDAS = 10;
const FOLGA_DA_BARRA = 1.6; // a barra vai até 1,6 vez a meta, para a marca dela não ficar na ponta

const somarPor = (lista, valorDe) => lista.reduce((soma, item) => soma + valorDe(item), 0);
const contarVitorias = jogos => jogos.filter(jogo => jogo.venceu).length;
const emPorcento = (parte, total) => Math.round((parte / total) * 100);
const cabecalho = (titulo, detalhe) =>
  `<div class="painel-cab"><h2>${titulo}</h2><span class="fraco">${detalhe}</span></div>`;

// ---------- Metas

// Barra: a marca clara é a meta; passou dela, fica vermelha.
function linhaDaMeta(metrica, { antes, meta, rival, tendencia, valor }, comTendencia) {
  const cumprida = valor <= meta;
  const teto = Math.max(meta * FOLGA_DA_BARRA, valor);
  const posicao = numero => Math.min(100, (numero / teto) * 100);
  const notas = [
    `até ${meta}`,
    rival != null && `rival ${umaCasa(rival)}`,
    comTendencia && tendencia && `antes ${umaCasa(antes)}: ${TENDENCIAS[tendencia]}`,
  ].filter(Boolean);
  return juntar(
    `<div class="meta-linha"><span>${NOME_DA_METRICA[metrica]}</span><b class="num">${umaCasa(valor)}</b>`,
    `<div class="trilho"><i class="${cumprida ? 'ok' : 'passou'}" style="width:${posicao(valor)}%"></i><u style="left:${posicao(meta)}%"></u></div>`,
    `<small><span class="${cumprida ? 'bom' : 'ruim'}">${cumprida ? '✓ na meta' : 'acima da meta'}</span> · ${notas.join(' · ')}</small></div>`,
  );
}

export function painelDeMetas({ janela, jogos, metaMortes, metricas }, metas, { comTendencia }) {
  const linhas = Object.entries(metricas).map(([metrica, dados]) =>
    linhaDaMeta(metrica, dados, comTendencia),
  );
  const ressalva = jogos < POUCAS_PARTIDAS ? ' Ainda é pouca partida para tirar conclusão.' : '';
  return juntar(
    `<section class="painel metas">${cabecalho('Metas', `últimos ${janela} jogos`)}`,
    linhas,
    `<p class="nota">${metaMortes} de ${janela} com até ${metas.mortes} mortes.${ressalva}</p></section>`,
  );
}

// ---------- Campeões e rotas

function linhaDoCampeao(jogos) {
  const { c: id } = jogos[0].eu;
  const vitorias = contarVitorias(jogos);
  const total = campo => somarPor(jogos, jogo => jogo.eu[campo]);
  return juntar(
    `<div class="linha">${retrato(id)}<span><b>${nomeDoCampeao(id)}</b>`,
    `<small>${contagem(jogos.length, 'jogo', 'jogos')} · ${vitorias}V ${jogos.length - vitorias}D</small></span>`,
    `<span class="num"><b>${emPorcento(vitorias, jogos.length)}%</b><small>${notaAma(total('k'), total('d'), total('a'))}</small></span></div>`,
  );
}

export function painelDeCampeoes(jogos) {
  const maisJogados = Object.values(Object.groupBy(jogos, jogo => jogo.eu.c))
    .sort((doA, doB) => doB.length - doA.length || doB[0].data - doA[0].data)
    .slice(0, CAMPEOES_NO_PAINEL);
  return `<section class="painel campeoes">${cabecalho('Campeões', 'vitórias · AMA')}${juntar(maisJogados.map(linhaDoCampeao))}</section>`;
}

export function painelDeRotas(jogos) {
  const linhas = POSICOES.map(rota => {
    const parte = jogos.filter(jogo => jogo.pos === rota).length / jogos.length;
    return `<div class="rota-linha"><span>${NOME_DA_ROTA[rota]}</span><div class="trilho"><i style="width:${parte * 100}%"></i></div><b class="num">${Math.round(parte * 100)}%</b></div>`;
  });
  const total = contagem(jogos.length, 'jogo', 'jogos');
  return `<section class="painel rotas">${cabecalho('Rotas jogadas', total)}${juntar(linhas)}</section>`;
}

// ---------- Recentes

function mediasRecentes(jogos) {
  const mediaDe = campo => somarPor(jogos, jogo => jogo.eu[campo]) / jogos.length;
  const abates = mediaDe('k');
  const mortes = mediaDe('d');
  const assistencias = mediaDe('a');
  const comParticipacao = jogos.filter(jogo => jogo.eu.kp != null);
  const participacao = somarPor(comParticipacao, jogo => jogo.eu.kp);
  const dosAbates = comParticipacao.length
    ? ` · ${emPorcento(participacao, comParticipacao.length)}% dos abates`
    : '';
  return juntar(
    `<div class="media num"><span>${umaCasa(abates)} / <span class="ruim">${umaCasa(mortes)}</span> / ${umaCasa(assistencias)}</span>`,
    `<b>${notaAma(abates, mortes, assistencias)}</b><span class="fraco">AMA${dosAbates}</span></div>`,
  );
}

export function painelDeRecentes(todos, metas) {
  const jogos = todos.slice(0, PARTIDAS_RECENTES);
  const vitorias = contarVitorias(jogos);
  const taxa = emPorcento(vitorias, jogos.length);
  const placar = `${contagem(jogos.length, 'jogo', 'jogos')} · ${vitorias}V ${jogos.length - vitorias}D`;
  return juntar(
    `<section class="painel recentes">${cabecalho('Partidas recentes', placar)}<div class="recentes-corpo">`,
    `<div class="rosca" role="img" aria-label="${taxa}% de vitórias" style="--v:${(vitorias / jogos.length) * 100}%"><b class="num">${taxa}%</b></div>`,
    mediasRecentes(jogos),
    '<div class="recentes-graf"><div class="legenda"><b>Mortes</b>',
    '<span><i style="background:var(--cedo)"></i>antes dos 14 min</span><span><i style="background:var(--tarde)"></i>depois</span>',
    `<span>linha: meta ${metas.mortes}</span></div><div class="rola">${graficoDeMortes(jogos.toReversed(), metas.mortes)}</div></div>`,
    '</div></section>',
  );
}
