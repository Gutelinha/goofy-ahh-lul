// O gráfico de mortes por partida e a dica que aparece ao passar o mouse ou focar uma coluna.
import { estado } from './estado.js';
import { diaEMes, minutosESegundos } from './formatos.js';
import { nomeDoCampeao, retrato } from './imagens.js';
import { $, juntar } from './pagina.js';

const ALTURA_DAS_COLUNAS = 84;
const BASE_DAS_COLUNAS = 104; // distância do topo do gráfico até o pé das colunas
const ESCALA_MINIMA = 10; // com poucas mortes, as colunas não crescem à toa
const VAO_ENTRE_PARTES = 2;
const MARGEM_DA_DICA = 4;

function coluna({ conta, data, eu, id }, alturaPorMorte) {
  const cedo = conta.cedo;
  const depois = eu.d - cedo;
  const alturaDepois = depois * alturaPorMorte - (cedo ? VAO_ENTRE_PARTES : 0);
  return juntar(
    `<div class="jogo" tabindex="0" data-jogo="${id}" aria-label="${diaEMes(data)}, ${nomeDoCampeao(eu.c)}: ${eu.d} mortes, ${cedo} antes dos 14 min">`,
    `<div class="colunaG"><b>${eu.d}</b>`,
    depois && `<i style="height:${alturaDepois}px;background:var(--tarde)"></i>`,
    cedo && `<i style="height:${cedo * alturaPorMorte}px;background:var(--cedo)"></i>`,
    `</div>${retrato(eu.c)}</div>`,
  );
}

export function graficoDeMortes(jogos, meta) {
  const alturaPorMorte = ALTURA_DAS_COLUNAS / Math.max(ESCALA_MINIMA, ...jogos.map(jogo => jogo.eu.d));
  const colunas = jogos.map(jogo => coluna(jogo, alturaPorMorte));
  const topoDaMeta = BASE_DAS_COLUNAS - meta * alturaPorMorte;
  return `<div class="grafico">${juntar(colunas)}<span class="meta" style="top:${topoDaMeta}px"></span></div>`;
}

// ---------- Dica

function textoDaDica({ data, eu, pos, rival, venceu }) {
  const mortes = eu.mortes.map(({ isolada, objetivo, s: segundos }) => {
    const detalhes = juntar(isolada && ' isolada', objetivo && ' antes de objetivo');
    return `<span class="fraco">${minutosESegundos(segundos)}${detalhes}</span>`;
  });
  return juntar(
    `<b>${nomeDoCampeao(eu.c)}, ${venceu ? 'vitória' : 'derrota'}</b> <span class="fraco">${diaEMes(data)}</span><br>`,
    `${eu.d} mortes${rival ? `, rival ${rival.d}` : ''}, meta até ${estado.diario.metas[pos].mortes}<br>`,
    mortes.join('<br>'),
  );
}

// À direita da coluna; sem espaço, à esquerda. Nunca sai da janela.
function posicionarDica(dica, elemento) {
  const { left, right, top } = elemento.getBoundingClientRect();
  const { offsetHeight: altura, offsetWidth: largura } = dica;
  const cabeADireita = right + largura + 2 * MARGEM_DA_DICA < innerWidth;
  const esquerda = cabeADireita
    ? right + MARGEM_DA_DICA
    : Math.max(MARGEM_DA_DICA, left - largura - MARGEM_DA_DICA);
  const limiteDeBaixo = innerHeight - altura - 2 * MARGEM_DA_DICA;
  dica.style.left = `${esquerda}px`;
  dica.style.top = `${Math.max(MARGEM_DA_DICA, Math.min(top, limiteDeBaixo))}px`;
}

export function esconderDica() {
  $('dica').hidden = true;
}
function mostrarDica({ target }) {
  const colunaApontada = target.closest?.('[data-jogo]');
  if (!colunaApontada) {
    esconderDica();
    return;
  }
  const jogo = estado.diario.jogos.find(({ id }) => String(id) === colunaApontada.dataset.jogo);
  if (!jogo) return;
  const dica = $('dica');
  dica.innerHTML = textoDaDica(jogo);
  dica.hidden = false;
  posicionarDica(dica, colunaApontada);
}

export function ligarGrafico(elemento) {
  for (const evento of ['mousemove', 'focusin']) elemento.addEventListener(evento, mostrarDica);
  for (const evento of ['mouseleave', 'focusout']) elemento.addEventListener(evento, esconderDica);
}
