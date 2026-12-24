// Todo clique da página passa por aqui: o atributo data-* do botão diz qual ação executar.
// Runas, feitiços, conjunto de itens e aceite só saem para o cliente por um destes cliques.
import { aceitarPartida } from './aceite.js';
import { abrirAjustes, encerrar, mudarFlash } from './ajustes.js';
import { abrirBusca, escolherCampeao } from './busca.js';
import { alternarDetalhe, buscarPartidasNovas, filtrarDiario, verMaisPartidas } from './diario.js';
import { levarItens } from './envio-itens.js';
import { aplicarRunas, trocarRuna } from './envio-runas.js';
import { escolherPrincipal } from './espera.js';
import { estado } from './estado.js';
import { escolherFeiticos, usarFeiticos } from './feiticos.js';
import { $ } from './pagina.js';
import { desenharAlertas, desenharPicks } from './picks.js';
import { desenharPlano } from './plano.js';
import {
  abrirSelecao,
  analisarComp,
  carregarPlano,
  corrigirRival,
  espiarPick,
  guardarTrio,
  limparComp,
  usarRota,
  voltarAsOpcoes,
} from './selecao.js';
import { forcarRota } from './sincronia.js';
import { mudarAba, sairDaSelecao } from './tela.js';

function mostrarFiltros(aberto) {
  $('filtros').hidden = !aberto;
  $('abrirFiltros').setAttribute('aria-expanded', aberto);
}

function abrirTela(tela) {
  if (!estado.base) return;
  const jaNaSelecao = tela === 'partida' && estado.aba === 'partida' && estado.modo;
  if (jaNaSelecao) sairDaSelecao();
  else mudarAba(tela);
}

function trocarDeRota(rota) {
  if (rota === estado.rota) return;
  usarRota(rota);
  if (estado.aoVivo) {
    forcarRota();
    return;
  }
  estado.compManual.rota = rota;
  analisarComp();
}

function tirarBan(id) {
  estado.comp.bans = estado.comp.bans.filter(banido => banido !== id);
  analisarComp();
}

function mudarPlano(mudancas) {
  Object.assign(estado, mudancas);
  desenharPlano();
}

const ACAO_DO_ID = {
  abrirFiltros: () => mostrarFiltros($('filtros').hidden),
  abrirAjustes,
  encerrar,
};

// Chave: o atributo data-* do botão. Cada ação recebe o dataset e o próprio botão.
const ACAO_DO_DADO = {
  // Em qualquer tela
  tela: ({ tela }) => abrirTela(tela),
  aceitar: aceitarPartida,
  flash: ({ flash }) => mudarFlash(flash),
  fechar: (dados, botao) => botao.closest('dialog').close(),
  // Espera
  principal: ({ principal }) => escolherPrincipal(principal),
  abrir: ({ abrir }) => abrirSelecao(abrir),
  voltar: sairDaSelecao,
  // Seleção
  rota: ({ rota }) => trocarDeRota(rota),
  trio: ({ trio }) => abrirBusca({ indiceDoTrio: Number(trio) }),
  lado: ({ lado, pos }) => abrirBusca({ lado, posicao: pos }),
  rival: ({ rival }) => corrigirRival(rival),
  maisBan: () => abrirBusca({}),
  ban: ({ ban }) => tirarBan(Number(ban)),
  limpar: limparComp,
  escolha: ({ escolha }) => escolherCampeao(Number(escolha)),
  pick: ({ pick }) => espiarPick(Number(pick)),
  opcoes: voltarAsOpcoes,
  maisPicks() {
    estado.verMaisPicks = !estado.verMaisPicks;
    desenharPicks();
  },
  maisAlertas() {
    estado.verMaisAlertas = !estado.verMaisAlertas;
    desenharAlertas();
  },
  outras() {
    estado.verOutrasOpcoes = !estado.verOutrasOpcoes;
    desenharPicks();
  },
  // Plano
  abaPlano: ({ abaPlano }) => mudarPlano({ abaDoPlano: abaPlano }),
  op: ({ op }) => mudarPlano({ opcaoDeRunas: Number(op), trocasDeRunas: {} }),
  troca({ troca }) {
    trocarRuna(Number(troca));
    desenharPlano();
  },
  aplicar: aplicarRunas,
  feitico({ feitico }) {
    escolherFeiticos(feitico.split(',').map(Number));
    desenharPlano();
  },
  tecla: ({ tecla }) => mudarPlano({ teclaRespondida: tecla }),
  usarFeiticos,
  conjunto: levarItens,
  denovo: carregarPlano,
  // Diário
  filtro: ({ filtro }) => filtrarDiario(filtro),
  maispartidas: verMaisPartidas,
  detalhe: ({ detalhe }) => alternarDetalhe(detalhe),
  coletar: buscarPartidasNovas,
};

function atenderClique({ target }) {
  if (!target.closest('.filtros')) mostrarFiltros(false);
  const botao = target.closest('button');
  if (!botao) return;
  const dado = Object.keys(botao.dataset).find(chave => Object.hasOwn(ACAO_DO_DADO, chave));
  const acao = ACAO_DO_ID[botao.id] ?? ACAO_DO_DADO[dado];
  acao?.(botao.dataset, botao);
}

function fecharFiltrosComEsc({ key }) {
  if (key !== 'Escape' || $('filtros').hidden) return;
  mostrarFiltros(false);
  $('abrirFiltros').focus();
}

function alternarTrio({ target }) {
  estado.usarTrio = target.checked;
  estado.focoManual = false;
  guardarTrio();
  analisarComp();
}

export function ligarCliques() {
  document.addEventListener('click', atenderClique);
  document.addEventListener('keydown', fecharFiltrosComEsc);
  $('usarTrio').addEventListener('change', alternarTrio);
  $('soMeus').addEventListener('change', analisarComp);
  $('maestria').addEventListener('change', analisarComp);
  // Arte que a Riot não tem some do cartão.
  $('picks').addEventListener(
    'error',
    ({ target }) => {
      if (target.className === 'arte') target.remove();
    },
    true,
  );
}
