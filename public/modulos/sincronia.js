// Conversa periódica com o servidor: a fase do cliente, a comp ao vivo e os dados do patch.
import { PARTIDA_ENCONTRADA, SELECAO } from '/fases.mjs';
import { lerDiario } from './diario.js';
import { desenhar, estado, programaFechado, rotaPrincipal, temCampeao } from './estado.js';
import { indexarRunas } from './imagens.js';
import { $, chamarApi } from './pagina.js';
import { analisarComp, manterRivalCorrigido, usarRota } from './selecao.js';

const CONSULTAR_CLIENTE_MS = 1500;
const STATUS_PARADO_MS = 60_000;
const STATUS_BAIXANDO_MS = 1000;
const STATUS_COM_ERRO_MS = 3000;
const LEITURAS_RUINS_PARA_SAIR = 2;

const janelaVisivel = () => document.visibilityState === 'visible';

// ---------- Fase do cliente

const NUMERO_DA_TELA = Number(new URLSearchParams(location.search).get('t')) || 0;
let proximaConsulta;
let leiturasRuins = 0;
let ultimaComp = '';

// "rota" vai sempre: sem ela o servidor acha que a página é antiga e abre outra janela.
const consultaDoCliente = () =>
  new URLSearchParams({
    t: NUMERO_DA_TELA,
    v: janelaVisivel() ? 1 : 0,
    rota: estado.rota,
    f: estado.rotaForcada ? 1 : 0,
  });

async function lerCliente() {
  try {
    const cliente = await chamarApi(`estado?${consultaDoCliente()}`);
    if (programaFechado()) consultarStatus();
    estado.falhasDeRede = 0;
    return cliente;
  } catch (erro) {
    if (erro.rede) estado.falhasDeRede++;
    return null;
  }
}

export async function consultarCliente() {
  clearTimeout(proximaConsulta);
  const cliente = await lerCliente();
  clearTimeout(proximaConsulta);
  proximaConsulta = setTimeout(consultarCliente, CONSULTAR_CLIENTE_MS);
  if (cliente) receberCliente(cliente);
  else desenhar();
}

function receberCliente(cliente) {
  if (cliente.fechar && !janelaVisivel()) window.close();
  const faseAnterior = estado.cliente?.fase;
  estado.cliente = cliente;
  const mudouDeFase = faseAnterior !== cliente.fase;
  if (mudouDeFase && cliente.fase === PARTIDA_ENCONTRADA) prepararAceite();

  const temComp = !!cliente.aliados && !Array.isArray(cliente.aliados);
  if (cliente.fase === SELECAO && estado.base && temComp) {
    leiturasRuins = 0;
    acompanharSelecao(cliente);
    return;
  }
  // Uma leitura ruim no meio da seleção não derruba a tela: sai só na segunda seguida.
  if (estado.aoVivo && ++leiturasRuins < LEITURAS_RUINS_PARA_SAIR) return;
  if (estado.aoVivo) terminarSelecao();
  else if (mudouDeFase) lerDiario();
  desenhar();
}

// Um diálogo aberto cobriria o botão de aceitar.
function prepararAceite() {
  estado.aceite = null;
  for (const dialogo of document.querySelectorAll('dialog[open]')) dialogo.close();
}

function terminarSelecao() {
  const { comp, rota, travado } = estado;
  Object.assign(estado, { aoVivo: false, rotaForcada: false, modo: null });
  if (temCampeao(comp)) estado.ultimaSelecao = { comp, rota, travado };
  lerDiario();
}

function comecarSelecao(rota) {
  Object.assign(estado, {
    modo: null,
    aba: 'partida',
    abaDoPlano: 'runas',
    aplicacaoDeRunas: null,
    trocaDeFeiticos: null,
  });
  ultimaComp = '';
  usarRota(rota);
  if ($('dlg').open) $('dlg').close();
}

function acompanharSelecao({ aliados, banindo, bans, bansDeles, bansNossos, inimigos, rota, travado }) {
  if (!estado.aoVivo) {
    comecarSelecao(rota);
  } else if (rota !== estado.rota) {
    usarRota(rota);
    ultimaComp = '';
  }
  estado.aoVivo = true;
  estado.travado = travado;
  const compLida = JSON.stringify([aliados, inimigos, bans, banindo]);
  if (compLida === ultimaComp) {
    desenhar();
    return;
  }
  ultimaComp = compLida;
  estado.banindo = banindo;
  estado.comp = { aliados, inimigos, bans, bansNossos, bansDeles };
  manterRivalCorrigido();
  analisarComp();
}

// A pessoa trocou de rota com a seleção ao vivo: a próxima leitura refaz tudo.
export function forcarRota() {
  estado.rotaForcada = true;
  ultimaComp = '';
  desenhar();
  consultarCliente();
}

// ---------- Download, patch e versão do programa

let proximoStatus;
let ultimaConsulta = 0;
let versaoDoPrograma = null;
let baseCarregada = null;
const dadosVistos = {}; // rota -> data dos dados que a análise usou

export async function consultarStatus() {
  clearTimeout(proximoStatus);
  const numero = ++ultimaConsulta;
  let espera = STATUS_COM_ERRO_MS;
  try {
    const status = await chamarApi('status');
    if (versaoDoPrograma && status.app !== versaoDoPrograma) {
      location.reload();
      return;
    }
    versaoDoPrograma = status.app;
    estado.status = status;
    await receberStatus(status);
    const baixando = status.progresso || !status.pronto || !status.rotas[rotaPrincipal()];
    espera = baixando ? STATUS_BAIXANDO_MS : STATUS_PARADO_MS;
  } catch {
    // Sem resposta: tenta de novo em seguida.
  }
  if (numero === ultimaConsulta) proximoStatus = setTimeout(consultarStatus, espera);
}

async function receberStatus(status) {
  if (status.pronto && baseCarregada !== status.patch + estado.base?.lang) await carregarBase(status.patch);
  reanalisarSeHouverDadosNovos(status);
  desenhar();
}

async function carregarBase(patch) {
  const base = await chamarApi('base');
  estado.runasPorId = indexarRunas(base.runas);
  if (!estado.preferencias) await lerPreferencias();
  estado.base = base;
  baseCarregada = patch + base.lang;
  consultarCliente();
  lerDiario();
  analisarComp();
}

function reanalisarSeHouverDadosNovos({ rotas }) {
  const { rota } = estado;
  const dataNova = rotas[rota]?.em;
  if (!dataNova || dataNova === dadosVistos[rota]) return;
  const jaTinhaDados = !!dadosVistos[rota];
  dadosVistos[rota] = dataNova;
  if (jaTinhaDados) analisarComp();
}

// A primeira versão guardava o trio de suporte no navegador.
async function migrarTrioDoNavegador() {
  const guardado = JSON.parse(localStorage.getItem('trio'));
  if (guardado?.ids) {
    await chamarApi('preferencias', { rota: 'support', trio: guardado.ids, usar: guardado.usar });
  }
  localStorage.removeItem('trio');
}
async function lerPreferencias() {
  await migrarTrioDoNavegador().catch(() => {});
  estado.preferencias = await chamarApi('preferencias');
  estado.rotaDoDiario = estado.preferencias.principal;
  usarRota(estado.preferencias.principal);
}
