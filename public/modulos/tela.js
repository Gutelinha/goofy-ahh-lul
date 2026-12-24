// Decide qual tela aparece e desenha o que é comum a todas: abas, selo, aviso e barra de aceite.
import { EM_JOGO, FIM_DE_JOGO, PARTIDA_ENCONTRADA } from '/fases.mjs';
import { barraDeAceite } from './aceite.js';
import { esconderDica } from './diario-grafico.js';
import { desenharDiario, lerDiario } from './diario.js';
import { desenharEspera } from './espera.js';
import { estado, programaFechado, rotaPrincipal } from './estado.js';
import { explicarFalha } from './formatos.js';
import { $, preencher } from './pagina.js';
import { desenharSelecao } from './times.js';

const TELA_DE_SELECAO = 'selecao';

// Devolve 'selecao', uma situação da tela de espera ou null enquanto não há resposta (para não piscar).
function telaAtual() {
  const { aoVivo, base, cliente, modo, status } = estado;
  if (programaFechado()) return 'encerrado';
  if (aoVivo) return TELA_DE_SELECAO;
  // O tempo para aceitar é curto: não espera os dados.
  if (cliente?.fase === PARTIDA_ENCONTRADA && !modo) return 'achada';
  if (!status || !cliente || (status.pronto && !base)) return null;
  return modo ? TELA_DE_SELECAO : situacaoDaEspera();
}

function situacaoDaEspera() {
  const { cliente, status } = estado;
  const { conectado, fase } = cliente;
  const faltamDados = !status.pronto || !status.rotas[rotaPrincipal()];
  if (EM_JOGO.includes(fase)) return 'partida';
  if (faltamDados) return status.erro && !status.progresso ? 'erro' : 'baixando';
  if (!conectado) return 'fechado';
  if (fase === 'Matchmaking') return 'fila';
  return FIM_DE_JOGO.includes(fase) ? 'pos' : 'aberto';
}

function marcarAba(nome) {
  for (const botao of document.querySelectorAll('[data-tela]')) {
    if (botao.dataset.tela === nome) botao.setAttribute('aria-current', 'page');
    else botao.removeAttribute('aria-current');
  }
}

function desenharSelo() {
  const { aoVivo, banindo, travado } = estado;
  $('selo').hidden = !aoVivo || programaFechado();
  if (!aoVivo) return;
  let momento = travado ? 'travado' : 'escolhendo';
  if (banindo) momento = 'banindo';
  preencher($('selo'), `<span class="ponto vivo" aria-hidden="true"></span>Ao vivo · ${momento}`);
}

function textoDoAviso(tela, noDiario) {
  const { status } = estado;
  if (programaFechado()) {
    return noDiario ? 'O programa foi fechado. Abra o goofy ahh lul de novo; esta tela volta sozinha.' : '';
  }
  if (!status?.erro || !tela || tela === 'erro') return '';
  const consequencia = status.pronto ? 'Usando os últimos dados salvos.' : 'Tento de novo em 1 minuto.';
  return `Não consegui atualizar (${explicarFalha(status.erro)}). ${consequencia}`;
}
function desenharAviso(texto) {
  $('aviso').hidden = !texto;
  $('aviso').textContent = texto;
}

// Fora da tela de espera, a partida encontrada vira uma barra no topo.
function desenharBarraDeAceite(tela, noDiario) {
  const encontrada = estado.cliente?.fase === PARTIDA_ENCONTRADA && !programaFechado();
  const visivel = encontrada && (noDiario || tela === TELA_DE_SELECAO);
  $('barraAceite').hidden = !visivel;
  preencher($('barraAceite'), visivel ? barraDeAceite() : '');
}

export function desenharTela() {
  const tela = telaAtual();
  const noDiario = estado.aba === 'diario' && !!estado.base;
  marcarAba(noDiario ? 'diario' : 'partida');
  $('diario').hidden = !noDiario;
  $('selecao').hidden = noDiario || tela !== TELA_DE_SELECAO;
  $('espera').hidden = noDiario || !tela || tela === TELA_DE_SELECAO;
  if (!noDiario) esconderDica();
  desenharSelo();
  desenharAviso(textoDoAviso(tela, noDiario));
  desenharBarraDeAceite(tela, noDiario);
  if (noDiario || !tela) return;
  if (tela === TELA_DE_SELECAO) desenharSelecao();
  else desenharEspera(tela);
}

export function mudarAba(aba) {
  estado.aba = aba;
  if (aba === 'diario') {
    desenharDiario();
    lerDiario();
  }
  desenharTela();
}

export function sairDaSelecao() {
  estado.modo = null;
  desenharTela();
  lerDiario();
}
