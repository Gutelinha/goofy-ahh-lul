// Janela de ajustes: início com o Windows, abertura da tela, tecla do Flash e encerrar o programa.
import { NOME_DA_ROTA, POSICOES } from '/rotas.mjs';
import { consultarCliente, estado } from './estado.js';
import { diaEHora, patchCurto } from './formatos.js';
import { $, chamarApi, escapar, juntar, preencher } from './pagina.js';

const OPCOES_DO_FLASH = [
  { tecla: '', nome: 'Automático' },
  { tecla: 'D', nome: 'D' },
  { tecla: 'F', nome: 'F' },
];
const AVISO_AO_ENCERRAR =
  'Encerrar o goofy ahh lul? O diário não registra partidas com ele fechado, mas recupera as últimas 20 quando você abrir de novo.';

function mostrarErro(texto) {
  $('ajusteErro').textContent = texto;
  $('ajusteErro').hidden = !texto;
}

// ---------- Abrir a janela

function resumoDosDados() {
  const { status } = estado;
  if (!status?.patch) return 'Ainda baixando.';
  const rotas = POSICOES.filter(rota => status.rotas[rota]).map(rota => {
    const { em, versao } = status.rotas[rota];
    return `<br>${NOME_DA_ROTA[rota]}: patch ${escapar(versao ?? '?')}, ${diaEHora(em)}`;
  });
  return `Patch ${escapar(patchCurto(status.patch))} · versão ${escapar(status.app)}${juntar(rotas)}`;
}

function notaDoFlash() {
  const { flash, flashVisto } = estado.preferencias ?? {};
  if (flash) return 'Se você já estiver com Flash na seleção, ele fica na tecla em que está.';
  const automatico = 'Automático usa a última tecla vista na seleção';
  return flashVisto ? `${automatico}: ${flashVisto}.` : `${automatico}. Ainda não vi nenhuma.`;
}

function desenharFlash() {
  const { preferencias } = estado;
  const escolhida = preferencias?.flash ?? '';
  const botoes = OPCOES_DO_FLASH.map(
    ({ tecla, nome }) =>
      `<button type="button" data-flash="${tecla}" aria-pressed="${tecla === escolhida}" ${preferencias ? '' : 'disabled'}>${nome}</button>`,
  );
  preencher($('flash'), juntar(botoes));
  $('flashNota').textContent = notaDoFlash();
}

async function lerInicio() {
  const { ligado } = await chamarApi('inicio');
  $('inicio').checked = ligado;
  $('inicio').disabled = false;
}
async function lerPreferenciasDaJanela() {
  const { flash, flashVisto, abrirNaPartida } = await chamarApi('preferencias');
  Object.assign(estado.preferencias, { flash, flashVisto, abrirNaPartida });
  $('abrirNaPartida').checked = abrirNaPartida;
  $('abrirNaPartida').disabled = false;
  desenharFlash();
}

export async function abrirAjustes() {
  mostrarErro('');
  desenharFlash();
  $('dadosDetalhe').innerHTML = resumoDosDados();
  $('ajustes').showModal();
  $('inicio').disabled = true;
  $('abrirNaPartida').disabled = true;
  // O que não puder ser lido continua desligado.
  await lerInicio().catch(() => {});
  await lerPreferenciasDaJanela().catch(() => {});
}

// ---------- Mudar

async function mudarCaixa(caixa, enviar) {
  caixa.disabled = true;
  mostrarErro('');
  try {
    await enviar(caixa.checked);
  } catch (erro) {
    caixa.checked = !caixa.checked;
    mostrarErro(erro.message);
  }
  caixa.disabled = false;
}

export async function mudarFlash(tecla) {
  const flash = tecla || null;
  mostrarErro('');
  try {
    await chamarApi('preferencias', { flash });
    estado.preferencias.flash = flash;
    desenharFlash();
    consultarCliente();
  } catch (erro) {
    mostrarErro(erro.message);
  }
}

export async function encerrar() {
  if (!confirm(AVISO_AO_ENCERRAR)) return;
  await chamarApi('encerrar', {}).catch(() => {});
  window.close();
  $('ajustes').close();
}

export function ligarAjustes() {
  $('inicio').addEventListener('change', ({ target: caixa }) =>
    mudarCaixa(caixa, async ligar => {
      const { ligado } = await chamarApi('inicio', { ligar });
      caixa.checked = ligado;
    }),
  );
  $('abrirNaPartida').addEventListener('change', ({ target: caixa }) =>
    mudarCaixa(caixa, abrirNaPartida => chamarApi('preferencias', { abrirNaPartida })),
  );
}
