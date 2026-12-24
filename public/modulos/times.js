// A parte de cima da seleção: os dois times, os bans, a rota e os filtros.
import { NOME_DA_ROTA, POSICOES } from '/rotas.mjs';
import { estado, montandoAMao, planoAberto, revendo } from './estado.js';
import { existeCampeao, nomeDoCampeao, retrato } from './imagens.js';
import { $, juntar, preencher } from './pagina.js';
import { desenharAlertas, desenharBansSugeridos, desenharDupla, desenharPicks } from './picks.js';
import { desenharPlano } from './plano.js';

const BARRA_DE_REVER =
  '<strong>Plano da última seleção</strong><span class="fraco">Como estava quando a seleção terminou.</span><button type="button" class="btn" data-voltar>Voltar</button>';

function barraManual() {
  const bans = estado.comp.bans
    .filter(existeCampeao)
    .map(
      id =>
        `<button type="button" data-ban="${id}" title="Tirar ${nomeDoCampeao(id)}" aria-label="Tirar o ban de ${nomeDoCampeao(id)}">${retrato(id)}</button>`,
    );
  return juntar(
    '<strong>Modo manual</strong><div class="bans"><span>Bans</span>',
    bans,
    '<button type="button" class="btn" data-mais-ban>Adicionar</button></div>',
    '<button type="button" class="btn txt" data-limpar>Limpar</button>',
    '<button type="button" class="btn" data-voltar>Voltar</button>',
  );
}

const listaDeBans = ids =>
  ids.length
    ? juntar(
        '<span>Bans</span>',
        ids
          .filter(existeCampeao)
          .map(id => `<span title="${nomeDoCampeao(id)}" style="margin:0">${retrato(id)}</span>`),
      )
    : '';

function vaga(lado, posicao) {
  const id = estado.comp[lado][posicao];
  const souEu = lado === 'aliados' && posicao === estado.rota;
  const podeCorrigir = estado.aoVivo && lado === 'inimigos' && !!id && posicao !== estado.rota;
  const editavel = montandoAMao();

  const figura = id ? retrato(id) : `<span class="vazio" aria-hidden="true">${editavel ? '+' : ''}</span>`;
  const conteudo = `${figura}<b>${id ? nomeDoCampeao(id) : 'Vazio'}</b><small>${souEu ? 'Você' : NOME_DA_ROTA[posicao]}</small>`;
  const classe = `slot ${souEu ? 'eu' : ''}`;
  const nome = id ? nomeDoCampeao(id) : '';
  if (podeCorrigir) {
    return `<button class="${classe}" type="button" data-rival="${posicao}" title="Clique se ${nome} for o seu adversário de rota">${conteudo}</button>`;
  }
  if (editavel) {
    return `<button class="${classe}" type="button" data-lado="${lado}" data-pos="${posicao}" title="${nome}">${conteudo}</button>`;
  }
  return `<div class="${classe}" title="${nome}">${conteudo}</div>`;
}
const desenharTime = lado => preencher($(lado), juntar(POSICOES.map(posicao => vaga(lado, posicao))));

function notaDaRota() {
  if (!estado.aoVivo) return '';
  if (estado.rotaForcada) return 'rota escolhida por você';
  return estado.cliente?.doCliente ? '' : 'o cliente não informou; confirme a sua rota';
}

function notaDosFiltros() {
  if (!estado.temPerfil) return 'Abra o cliente do LoL para usar estes filtros.';
  return estado.usarTrio ? 'Com "Só meus 3" ligado, valem os seus três.' : '';
}

function desenharControles() {
  const { trio, usarTrio, temPerfil } = estado;
  const rever = revendo();
  preencher(
    $('rotas'),
    juntar(
      POSICOES.map(
        rota =>
          `<button type="button" data-rota="${rota}" aria-pressed="${rota === estado.rota}" ${rever ? 'disabled' : ''}>${NOME_DA_ROTA[rota]}</button>`,
      ),
    ),
  );
  $('notaRota').textContent = notaDaRota();

  // Revendo, a comp é só para consulta.
  document.querySelector('.trio').hidden = rever;
  document.querySelector('.filtros').hidden = rever;
  $('usarTrio').checked = usarTrio;
  const botaoDoTrio = (id, indice) =>
    existeCampeao(id) &&
    `<button type="button" data-trio="${indice}" title="Trocar ${nomeDoCampeao(id)}" aria-label="Trocar ${nomeDoCampeao(id)}">${retrato(id)}</button>`;
  preencher($('trio'), juntar(trio.map(botaoDoTrio)));

  $('soMeus').disabled = usarTrio || !temPerfil;
  $('maestria').disabled = !temPerfil;
  const foraDoPadrao = [!usarTrio && $('soMeus').checked, !$('maestria').checked].filter(Boolean).length;
  $('abrirFiltros').textContent = foraDoPadrao ? `Filtros · ${foraDoPadrao}` : 'Filtros';
  $('filtrosNota').textContent = notaDosFiltros();
}

export function desenharSelecao() {
  const editavel = montandoAMao();
  $('barraModo').hidden = estado.aoVivo;
  if (!estado.aoVivo) preencher($('barraModo'), revendo() ? BARRA_DE_REVER : barraManual());

  desenharTime('aliados');
  desenharTime('inimigos');
  const { bans, bansNossos = bans, bansDeles = [] } = estado.comp;
  preencher($('bansNos'), editavel ? '' : listaDeBans(bansNossos));
  preencher($('bansEles'), editavel ? '' : listaDeBans(bansDeles));
  desenharControles();

  $('colunas').classList.toggle('escolha', !planoAberto());
  desenharBansSugeridos();
  desenharPicks();
  desenharAlertas();
  desenharDupla();
  desenharPlano();
}
