// Uma partida do diário: a linha e o detalhe que abre embaixo dela.
import { NOME_DA_ROTA } from '/rotas.mjs';
import { estado } from './estado.js';
import { diaEMes, haQuantoTempo, milhar, minutosESegundos, notaAma, umaCasa } from './formatos.js';
import {
  existeFeitico,
  imagemDaArvore,
  imagemDaRuna,
  imagemDoFeitico,
  imagemDoItem,
  nomeDoCampeao,
  retrato,
  SEM_IMAGEM,
} from './imagens.js';
import { escapar, juntar } from './pagina.js';

const SETA =
  '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6l5 5 5-5"/></svg>';

const inteiro = fracao => `${Math.round(fracao * 100)}%`;
// Espaço que a partida deixou vazio vem como 0.
const figuras = (ids, figuraDe) => juntar((ids ?? []).map(id => (id ? figuraDe(id) : SEM_IMAGEM)));

const informacoes = ({ data, dur: duracao, filaNome, pos, venceu }, mostrarRota) =>
  juntar(
    `<div class="p-info"><b>${escapar(filaNome)}</b><span title="${diaEMes(data)}">${haQuantoTempo(data)}</span>`,
    mostrarRota && `<span>${NOME_DA_ROTA[pos]}</span>`,
    `<hr><strong>${venceu ? 'Vitória' : 'Derrota'}</strong><span class="num">${minutosESegundos(duracao)}</span></div>`,
  );

function campeaoFeiticosERunas({ c: id, feiticos, nivel, runas }) {
  const figuraDoFeitico = feitico => (existeFeitico(feitico) ? imagemDoFeitico(feitico) : SEM_IMAGEM);
  const figuraDaRuna = runa => imagemDaRuna(runa) || imagemDaArvore(runa);
  return juntar(
    `<div class="p-camp"><span class="p-cara">${retrato(id)}${nivel ? `<em class="num">${nivel}</em>` : ''}</span>`,
    feiticos && `<span class="p-par">${figuras(feiticos, figuraDoFeitico)}</span>`,
    feiticos && `<span class="p-par redondo">${figuras(runas, figuraDaRuna)}</span>`,
    '</div>',
  );
}

const placar = ({ k: abates, d: mortes, a: assistencias }) =>
  juntar(
    `<div class="p-kda num"><b>${abates} <i>/</i> <span class="ruim">${mortes}</span> <i>/</i> ${assistencias}</b>`,
    `<span>${notaAma(abates, mortes, assistencias)} AMA</span></div>`,
  );

const numeros = ({ cs: farm, kp: participacao, visao }, minutos) =>
  juntar(
    `<div class="p-num num"><span>${participacao == null ? '–' : inteiro(participacao)} dos abates</span>`,
    farm != null && `<span>${farm} de farm (${umaCasa(farm / minutos)})</span>`,
    `<span>${umaCasa(visao / minutos)} visão/min</span></div>`,
  );

function etiquetasDeMortes({ conta, eu, pos }) {
  const metas = estado.diario.metas[pos];
  const etiqueta = (metrica, singular, plural) => {
    const quantas = conta[metrica];
    return (
      quantas > 0 &&
      `<span class="chip ${quantas > metas[metrica] ? 'ruim' : ''}">${quantas} ${quantas === 1 ? singular : plural}</span>`
    );
  };
  return juntar(
    eu.d <= metas.mortes && '<span class="chip bom">✓ na meta</span>',
    etiqueta('cedo', 'morte cedo', 'mortes cedo'),
    etiqueta('isoladas', 'isolada', 'isoladas'),
    etiqueta('objetivo', 'antes de objetivo', 'antes de objetivo'),
  );
}

// "Eu" é a primeira vez que o meu campeão aparece no meu time.
function retratosDoTime(ids, meuCampeao) {
  const minhaPosicao = ids.indexOf(meuCampeao);
  const retratos = ids.map(
    (id, posicao) =>
      `<span class="${posicao === minhaPosicao ? 'eu' : ''}" title="${nomeDoCampeao(id)}">${retrato(id)}</span>`,
  );
  return `<div>${juntar(retratos)}</div>`;
}
function times({ eu, rival, times: doisTimes }) {
  if (doisTimes) return retratosDoTime(doisTimes[0], eu.c) + retratosDoTime(doisTimes[1]);
  return rival ? `<div><span>${retrato(rival.c)}</span><small>rival</small></div>` : '';
}

// ---------- Detalhe

function linhaDoDuelo(titulo, jogador) {
  const { a, c: id, d, dano, k, kp: participacao, ouro, visao } = jogador;
  const partes = [
    `${k}/${d}/${a}`,
    participacao != null && `${inteiro(participacao)} dos abates`,
    `visão ${visao}`,
    dano && `${milhar(dano)} de dano`,
    dano && `${milhar(ouro)} de ouro`,
  ].filter(Boolean);
  return `<div>${retrato(id)}<span><b>${titulo}: ${nomeDoCampeao(id)}</b><small class="num">${partes.join(' · ')}</small></span></div>`;
}

function etiquetaDaMorte({ isolada, objetivo, s: segundos }) {
  const motivos = [isolada && ' isolada', objetivo && ' antes de objetivo'].filter(Boolean).join(',');
  return `<span class="chip"><b class="num">${minutosESegundos(segundos)}</b>${motivos}</span>`;
}

const detalheDaPartida = ({ eu, rival }) =>
  juntar(
    `<div class="p-mais"><div class="p-duelo">${linhaDoDuelo('Você', eu)}${rival ? linhaDoDuelo('Rival', rival) : ''}</div>`,
    `<div><h3>${eu.mortes.length ? 'Suas mortes' : 'Você não morreu nesta partida'}</h3>`,
    `<div class="chips">${juntar(eu.mortes.map(etiquetaDaMorte))}</div></div></div>`,
  );

export function linhaDaPartida(jogo, { aberta, mostrarRota }) {
  const { eu } = jogo;
  return juntar(
    `<article class="partida ${jogo.venceu ? 'v' : 'd'}">${informacoes(jogo, mostrarRota)}`,
    `<div class="p-meio"><div class="p-linha">${campeaoFeiticosERunas(eu)}${placar(eu)}${numeros(eu, jogo.dur / 60)}</div>`,
    '<div class="p-linha">',
    eu.itens && `<div class="p-itens">${figuras(eu.itens, imagemDoItem)}</div>`,
    `<div class="chips">${etiquetasDeMortes(jogo)}</div></div></div>`,
    `<div class="p-times">${times(jogo)}</div>`,
    `<button type="button" class="p-abrir" data-detalhe="${jogo.id}" aria-expanded="${aberta}" aria-label="Detalhes da partida com ${nomeDoCampeao(eu.c)}">${SETA}</button>`,
    aberta && detalheDaPartida(jogo),
    '</article>',
  );
}
