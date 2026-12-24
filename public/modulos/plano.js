// O painel do plano: cabeçalho, botões que levam ao cliente e as três abas.
import { EM_JOGO } from '/fases.mjs';
import { abaComoJogar } from './aba-como-jogar.js';
import { abaItens } from './aba-itens.js';
import { abaRunas } from './aba-runas.js';
import { estado, meuCampeao, planoAberto, revendo } from './estado.js';
import { botaoDeItens, recadoDeItens } from './envio-itens.js';
import { nomeDoCampeao, retrato } from './imagens.js';
import { aplicacaoAtual, botaoDeRunas, recadoDeRunas } from './envio-runas.js';
import { $, escapar, juntar, preencher, recolhido } from './pagina.js';

const ABAS = { runas: abaRunas, itens: abaItens, jogo: abaComoJogar };
const FONTE =
  '<p>Vitórias, uso e jogos são estatística do OP.GG (Esmeralda ou superior). Motivos ligados à comp, alertas e cenários são regras deste app.</p>';

// Durante a partida nada disso muda mais: revendo o plano, os botões não aparecem.
const podeAgir = () => !(revendo() && EM_JOGO.includes(estado.cliente?.fase));

function subtitulo(plano) {
  if (!plano) return '';
  return plano.rival ? `Runas contra ${nomeDoCampeao(plano.rival)}` : 'Runas gerais, ainda sem adversário';
}

function botoesDeAcao(comItens, comRunas) {
  if (!comItens && !comRunas) return '';
  const aplicacao = comRunas ? aplicacaoAtual() : null;
  return juntar(
    '<div class="acao"><div class="acao-botoes">',
    comItens && botaoDeItens(),
    comRunas && botaoDeRunas(aplicacao),
    '</div>',
    recadoDeRunas(aplicacao),
    comItens && recadoDeItens(),
    '</div>',
  );
}

const cabecalho = (plano, botoes) =>
  juntar(
    !meuCampeao() && '<button type="button" class="btn voltar" data-opcoes>‹ Voltar às opções</button>',
    `<div class="plano-cab">${retrato(estado.foco)}<div><h1>${nomeDoCampeao(estado.foco)}</h1><p>${subtitulo(plano)}</p></div>${botoes}</div>`,
  );

function semPlano() {
  if (!estado.erroDoPlano) {
    return '<p class="fraco" style="margin-top:20px" role="status">Buscando runas…</p>';
  }
  return `<p style="margin:20px 0 12px">${escapar(estado.erroDoPlano)}</p><button type="button" class="btn" data-denovo>Tentar de novo</button>`;
}

function botoesDasAbas({ dicas }) {
  const importantes = dicas.filter(dica => dica.alta).length;
  const destaque = importantes ? ` · ${importantes} ${importantes > 1 ? 'importantes' : 'importante'}` : '';
  const nomes = { runas: 'Runas', itens: 'Itens', jogo: `Como jogar${destaque}` };
  const botoes = Object.entries(nomes).map(
    ([aba, nome]) =>
      `<button type="button" data-aba-plano="${aba}" aria-pressed="${aba === estado.abaDoPlano}">${nome}</button>`,
  );
  return `<div class="abas" role="group" aria-label="Partes do plano">${juntar(botoes)}</div>`;
}

export function desenharPlano() {
  const { abaDoPlano, cliente, foco, plano } = estado;
  const comRunas = !!plano?.runas.length && podeAgir();
  const comItens = !!plano?.partida.length && podeAgir() && !!cliente?.conectado;
  const aberto = !!foco && planoAberto();
  $('plano').hidden = !aberto;
  $('selecao').classList.toggle('com-acao', aberto && (comItens || comRunas));
  if (!aberto) return;
  preencher(
    $('plano'),
    juntar(
      cabecalho(plano, botoesDeAcao(comItens, comRunas)),
      plano
        ? [
            botoesDasAbas(plano),
            `<div class="pilha">${ABAS[abaDoPlano](plano)}</div>`,
            recolhido('fonte', 'De onde vêm estes números', FONTE, 'ler fonte'),
          ]
        : semPlano(),
    ),
  );
}
