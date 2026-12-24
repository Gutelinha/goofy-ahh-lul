// De onde vem a comp da tela (cliente, montada à mão ou a última) e os pedidos de análise e de plano.
import { POSICOES } from '/rotas.mjs';
import {
  compVazia,
  consultarStatus,
  desenhar,
  estado,
  meuCampeao,
  picksVisiveis,
  rotaPrincipal,
} from './estado.js';
import { $, chamarApi } from './pagina.js';

const NOVA_TENTATIVA_MS = 1500;

// Resposta atrasada de um pedido antigo é descartada: só vale a do último número.
let ultimaAnalise = 0;
let ultimoPlano = 0;

export function usarRota(rota) {
  Object.assign(estado, {
    rota,
    rivalCorrigido: null,
    foco: null,
    focoManual: false,
    plano: null,
    erroDoPlano: '',
    picks: [],
    alertasGerais: [],
    bansDoTrio: [],
    erroDosPicks: '',
    analisado: false,
    feiticoEscolhido: null,
    verMaisPicks: false,
    verMaisAlertas: false,
    verOutrasOpcoes: false,
  });
  if (estado.preferencias) {
    const { trio, usar } = estado.preferencias.rotas[rota];
    Object.assign(estado, { trio, usarTrio: usar });
  }
  ultimaAnalise++;
  ultimoPlano++;
}

export function abrirSelecao(modo) {
  const alvo = modo === 'rever' ? estado.ultimaSelecao : estado.compManual;
  if (modo === 'manual') {
    alvo.comp ??= compVazia();
    alvo.rota ??= rotaPrincipal();
  }
  Object.assign(estado, {
    modo,
    aba: 'partida',
    banindo: false,
    travado: modo === 'rever' && !!alvo.travado,
  });
  // Revendo logo depois da seleção, o plano ainda está pronto na memória.
  if (estado.comp !== alvo.comp || estado.rota !== alvo.rota || !estado.plano) {
    usarRota(alvo.rota);
    estado.comp = alvo.comp;
    analisarComp();
  }
  desenhar();
  scrollTo(0, 0);
}

export function limparComp() {
  estado.comp = compVazia();
  estado.compManual.comp = estado.comp;
  estado.focoManual = false;
  estado.foco = null;
  analisarComp();
}

// O que o servidor precisa saber da tela para analisar a comp.
export const pedidoDaComp = () => ({
  rota: estado.rota,
  aliados: estado.comp.aliados,
  inimigos: estado.comp.inimigos,
  bans: estado.comp.bans,
  trio: estado.usarTrio ? estado.trio : undefined,
  soMeus: !estado.usarTrio && $('soMeus').checked,
  maestria: $('maestria').checked,
});

const focarNoMelhor = () => {
  estado.focoManual = false;
  estado.foco = picksVisiveis()[0]?.id ?? null;
};

// Mantém o que a pessoa abriu para espiar, se ainda estiver na lista.
function ajustarFoco() {
  if (meuCampeao()) {
    estado.foco = meuCampeao();
    estado.focoManual = false;
    return;
  }
  const aindaVisivel = picksVisiveis().some(pick => pick.id === estado.foco);
  if (!estado.focoManual || !aindaVisivel) focarNoMelhor();
}

// A comp mudou: refaz a análise e o plano. A espera nunca passa por aqui.
export async function analisarComp() {
  if (!estado.aoVivo && !estado.modo) return;
  desenhar();
  const numero = ++ultimaAnalise;
  try {
    const analise = await chamarApi('analise', pedidoDaComp());
    if (numero !== ultimaAnalise) return;
    Object.assign(estado, {
      picks: analise.picks,
      alertasGerais: analise.alertas,
      bansDoTrio: analise.bansTrio,
      temPerfil: analise.temPerfil,
      erroDosPicks: '',
      analisado: true,
    });
    ajustarFoco();
    desenhar();
    carregarPlano();
  } catch (erro) {
    if (numero !== ultimaAnalise) return;
    const progresso = estado.status?.progresso;
    const daRota = progresso?.rota === estado.rota;
    estado.erroDosPicks = erro.message + (daRota ? ` ${progresso.feito} de ${progresso.total}.` : '');
    desenhar();
    setTimeout(() => {
      if (numero !== ultimaAnalise) return;
      consultarStatus();
      analisarComp();
    }, NOVA_TENTATIVA_MS);
  }
}

export async function carregarPlano() {
  if (!estado.foco) return;
  const numero = ++ultimoPlano;
  const id = estado.foco;
  if (estado.plano?.id !== id) {
    estado.plano = null;
    estado.erroDoPlano = '';
  }
  desenhar();
  try {
    const plano = await chamarApi('plano', { ...pedidoDaComp(), id });
    if (numero !== ultimoPlano) return;
    // Plano igual continua sendo o mesmo objeto: as trocas de runa e o aviso dos itens valem para ele.
    if (JSON.stringify(plano) !== JSON.stringify(estado.plano)) {
      Object.assign(estado, { plano, opcaoDeRunas: 0, trocasDeRunas: {} });
    }
    estado.erroDoPlano = '';
  } catch (erro) {
    if (numero !== ultimoPlano) return;
    estado.plano = null;
    estado.erroDoPlano = erro.message;
  }
  desenhar();
}

export function espiarPick(id) {
  estado.foco = id;
  estado.focoManual = true;
  desenhar();
  if ($('colunas').getBoundingClientRect().top < 0) $('colunas').scrollIntoView();
  carregarPlano();
}

export function voltarAsOpcoes() {
  focarNoMelhor();
  desenhar();
  carregarPlano();
}

// "Este é o meu adversário": segura a correção enquanto o campeão continuar no time inimigo.
export function manterRivalCorrigido() {
  const { inimigos } = estado.comp;
  const { rota, rivalCorrigido } = estado;
  if (!rivalCorrigido) return;
  const rotaDele = POSICOES.find(posicao => inimigos[posicao] === rivalCorrigido);
  if (!rotaDele) {
    estado.rivalCorrigido = null;
    return;
  }
  if (rotaDele === rota) return;
  const quemEstava = inimigos[rota];
  inimigos[rota] = rivalCorrigido;
  if (quemEstava) inimigos[rotaDele] = quemEstava;
  else delete inimigos[rotaDele];
}

export function corrigirRival(posicao) {
  estado.rivalCorrigido = estado.comp.inimigos[posicao];
  manterRivalCorrigido();
  analisarComp();
}

export function guardarTrio() {
  const { preferencias, rota, trio, usarTrio } = estado;
  if (preferencias) preferencias.rotas[rota] = { trio, usar: usarTrio };
  return chamarApi('preferencias', { rota, trio, usar: usarTrio }).catch(() => {});
}
