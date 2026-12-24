// Aba Runas: as opções de página, a página aberta, a ordem das habilidades, os ajustes pela comp e os feitiços.
import { NOME_DA_ROTA } from '/rotas.mjs';
import { paginaEscolhida } from './envio-runas.js';
import { estado } from './estado.js';
import { blocoDeFeiticos } from './feiticos.js';
import { milhar, porcentagem, POUCOS_JOGOS } from './formatos.js';
import {
  arvoreDeRunas,
  imagemDaArvore,
  imagemDaRuna,
  imagemDoFragmento,
  nomeDaRuna,
  nomeDoCampeao,
} from './imagens.js';
import { caixa, escapar, juntar } from './pagina.js';

const AMOSTRA_PEQUENA = 200;
const FRAGMENTOS_NA_PAGINA = [6, 7, 8];

// ---------- Opções

function numerosDaOpcao({ confronto, geral }, rival) {
  const valeOConfronto = confronto && (confronto.jogos >= POUCOS_JOGOS || !geral);
  const amostra = valeOConfronto ? confronto : geral;
  if (!amostra) return '';
  if (amostra.jogos < POUCOS_JOGOS) return 'poucos jogos neste patch';
  const origem = rival && !valeOConfronto ? ' no geral' : '';
  return `${porcentagem(amostra.wr)}${origem} · ${milhar(amostra.jogos)} jogos`;
}

function opcoesDeRunas({ rival, runas }) {
  const usoDe = opcao => (rival ? opcao.usoC : opcao.uso);
  const maiorUso = Math.max(...runas.map(usoDe));
  const rotulo = (opcao, indice) => {
    if (indice === 0) return 'Recomendada';
    return usoDe(opcao) === maiorUso ? 'Mais usada' : `Opção ${indice + 1}`;
  };
  const botoes = runas.map((opcao, indice) => {
    const [runaChave] = opcao.perks;
    return juntar(
      `<button type="button" data-op="${indice}" aria-pressed="${indice === estado.opcaoDeRunas}">${imagemDaRuna(runaChave)}`,
      `<span><b>${rotulo(opcao, indice)}</b>${nomeDaRuna(runaChave)} + ${nomeDaRuna(opcao.secundaria)}`,
      `<br><span class="num">${numerosDaOpcao(opcao, rival)}</span></span></button>`,
    );
  });
  return `<div class="opcoes" role="group" aria-label="Opções de runas">${juntar(botoes)}</div>`;
}

// ---------- Página aberta

const marcaDeTroca = (indice, texto) =>
  estado.trocasDeRunas[indice] == null ? '' : ` <span class="imp">${texto}</span>`;

// As opções da linha aparecem apagadas ao lado da escolhida, como no cliente: dá para conferir de relance.
function linhaDeRuna(id, indice, arvore) {
  const daLinha = arvore?.slots.find(linha => linha.runes.some(runa => runa.id === id))?.runes ?? [{ id }];
  const descricao = (estado.runasPorId[id]?.shortDesc ?? '').replace(/<[^>]+>/g, '');
  const opcoes = daLinha.map(
    runa => `<span class="${runa.id === id ? 'sim' : ''}">${imagemDaRuna(runa.id)}</span>`,
  );
  return juntar(
    `<div class="runa varias ${indice === 0 ? 'chave' : ''}" title="${escapar(descricao)}">`,
    `<span class="opcs" aria-hidden="true">${juntar(opcoes)}</span>`,
    `<span>${nomeDaRuna(id)}${marcaDeTroca(indice, 'trocada')}</span></div>`,
  );
}

const linhaDeFragmento = (id, indice) =>
  juntar(
    `<div class="runa"><span class="opcs" aria-hidden="true"><span class="sim">${imagemDoFragmento(id)}</span></span>`,
    `<span>${nomeDaRuna(id)}${marcaDeTroca(indice, 'trocado')}</span></div>`,
  );

function paginaAberta() {
  const { principal, secundaria, perks } = paginaEscolhida();
  const titulo = (id, papel) => `${imagemDaArvore(id)}${nomeDaRuna(id)}<small>${papel}</small>`;
  const linhas = (id, inicio, fim) =>
    juntar(
      perks.slice(inicio, fim).map((runa, ordem) => linhaDeRuna(runa, inicio + ordem, arvoreDeRunas(id))),
    );
  return juntar(
    '<div class="par tres">',
    caixa(titulo(principal, 'principal'), linhas(principal, 0, 4)),
    caixa(titulo(secundaria, 'secundária'), linhas(secundaria, 4, 6)),
    caixa('Fragmentos', juntar(FRAGMENTOS_NA_PAGINA.map(indice => linhaDeFragmento(perks[indice], indice)))),
    '</div>',
  );
}

// ---------- Habilidades e avisos

function ordemDasHabilidades({ inicio, ordem }) {
  if (!ordem && !inicio) return '';
  const teclas = lista =>
    `<span class="teclas">${lista.map(tecla => `<kbd>${escapar(tecla)}</kbd>`).join('<i aria-hidden="true">›</i>')}</span>`;
  const linha = (rotulo, lista) => `<div class="dado"><span>${rotulo}</span>${teclas(lista)}</div>`;
  return caixa(
    'Habilidades',
    juntar(ordem && linha('Subir primeiro', ordem), inicio && linha(`Níveis 1 a ${inicio.length}`, inicio)),
    'habil',
  );
}

function ajustesPelaComp({ ajustes }) {
  if (!ajustes.length) return '';
  const linhas = ajustes.map(({ indice, de, para, txt }, ordem) => {
    const trocada = estado.trocasDeRunas[indice] === para;
    return juntar(
      '<div class="ajuste"><span><span class="imp">Ajuste pela comp:</span> ',
      `${nomeDaRuna(de)} por <strong>${nomeDaRuna(para)}</strong>, ${escapar(txt)}.</span>`,
      `<button type="button" class="btn" data-troca="${ordem}" aria-pressed="${trocada}">${trocada ? 'Desfazer' : 'Trocar'}</button></div>`,
    );
  });
  return `<div>${juntar(linhas)}</div>`;
}

function avisoDeAmostra({ id, runas }) {
  const maiorAmostra = Math.max(...runas.map(opcao => opcao.geral?.jogos ?? 0));
  if (maiorAmostra >= AMOSTRA_PEQUENA) return '';
  const texto = `só ${milhar(maiorAmostra)} jogos com a runa mais usada de ${nomeDoCampeao(id)} em ${NOME_DA_ROTA[estado.rota]} neste patch. Use como ponto de partida.`;
  return `<p class="ajuste"><span><span class="imp">Amostra pequena:</span> ${texto}</span></p>`;
}

export function abaRunas(plano) {
  const habilidades = ordemDasHabilidades(plano);
  const opcoesDeFeiticos = plano.feiticos?.opcoes ?? [];
  const feiticos = opcoesDeFeiticos.length > 0 && blocoDeFeiticos(opcoesDeFeiticos);
  if (!plano.runas.length) {
    const vazio = '<p class="fraco">Sem amostra suficiente de runas para este campeão.</p>';
    return juntar(caixa('Runas', vazio), habilidades, feiticos);
  }
  return juntar(
    opcoesDeRunas(plano),
    paginaAberta(),
    habilidades,
    ajustesPelaComp(plano.runas[estado.opcaoDeRunas]),
    avisoDeAmostra(plano),
    feiticos,
  );
}
