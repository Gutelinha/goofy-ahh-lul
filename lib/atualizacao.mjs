// Mantém os dados do patch em dia: base, frequência por rota e confrontos de cada rota.
import {
  carregarRota,
  estaFresca,
  gravar,
  ler,
  lerBase,
  lerMeta,
  lerPatchAtual,
  lerRotaSalva,
  limparCache,
} from './dados.mjs';
import { rotaMaisJogada } from './diario.mjs';
import { erroHttp } from './erros.mjs';
import { lerEstado, lerIdioma } from './lcu.mjs';
import { lerPrincipal } from './preferencias.mjs';
import { NOME_DA_ROTA, POSICOES } from './rotas.mjs';

const IDIOMA_PADRAO = 'pt_BR';
const FORMATO_DO_IDIOMA = /^[a-z]{2}_[A-Z]{2}$/;
const CONFERIR_PATCH_MS = 30 * 60_000;
const OCIOSO_MS = 2 * 60_000;
const INTERVALO_MS = 60_000;

// O que já foi baixado e como está o download. rotas: dados por rota.
export const acervo = { base: null, meta: null, rotas: {}, progresso: null, erro: null };

let rotaPedida = null; // a que a tela está esperando fura a fila
let patchConferidoEm = 0;
let ultimoUso = 0;
let emAndamento = null;

export const rotaPrincipal = async () => (await lerPrincipal()) ?? (await rotaMaisJogada()) ?? 'support';

const rotaEmDia = rota => estaFresca(acervo.rotas[rota], acervo.base);
const patchVencido = () => Date.now() - patchConferidoEm > CONFERIR_PATCH_MS;
const paginaOciosa = () => Date.now() - ultimoUso > OCIOSO_MS;
const emUso = async () => !paginaOciosa() || (await lerEstado()).conectado;

async function descobrirIdioma() {
  const doCliente = await lerIdioma().catch(() => null);
  return doCliente ?? (await ler('idioma'))?.lang ?? IDIOMA_PADRAO;
}

async function atualizarBase() {
  const lang = await descobrirIdioma();
  const patch = await lerPatchAtual();
  if (acervo.base?.patch !== patch || acervo.base.lang !== lang) {
    acervo.base = await lerBase(patch, FORMATO_DO_IDIOMA.test(lang) ? lang : IDIOMA_PADRAO);
    await gravar('idioma', { lang });
  }
  patchConferidoEm = Date.now();
  limparCache();
}

// Baixa primeiro a rota pedida na tela, depois a principal e por fim as outras; só com o LoL ou a página abertos.
async function atualizarRotas() {
  const principal = await rotaPrincipal();
  const falharam = new Set();
  let erroDaUltima = null;
  const proxima = () =>
    [rotaPedida, principal, ...POSICOES].find(rota => rota && !falharam.has(rota) && !rotaEmDia(rota));
  for (let rota = proxima(); rota && (await emUso()); rota = proxima()) {
    const aoAndar = (feito, total) => {
      acervo.progresso = { rota, feito, total };
    };
    try {
      acervo.rotas[rota] = await carregarRota(acervo.base, acervo.meta.posicoes, rota, aoAndar);
    } catch (erro) {
      falharam.add(rota);
      erroDaUltima = erro.message;
    }
  }
  acervo.erro = erroDaUltima;
}

async function atualizarTudo() {
  try {
    if (!acervo.base || patchVencido()) await atualizarBase();
    acervo.meta = await lerMeta(acervo.base);
    for (const rota of POSICOES) acervo.rotas[rota] ??= (await lerRotaSalva(rota)) ?? undefined;
    await atualizarRotas();
  } catch (erro) {
    acervo.erro = erro.message;
    console.error('Atualização falhou:', erro.message);
  } finally {
    acervo.progresso = null;
    emAndamento = null;
  }
}
function atualizar() {
  emAndamento ??= atualizarTudo();
}

// De minuto em minuto: barato quando está tudo em dia, e tenta de novo se a internet ainda não tinha subido.
async function conferir() {
  const incompleto = !acervo.base || !acervo.meta || acervo.erro || patchVencido();
  if (incompleto || (POSICOES.some(rota => !rotaEmDia(rota)) && (await emUso()))) atualizar();
}

export function manterAtualizado() {
  atualizar();
  setInterval(conferir, INTERVALO_MS);
}

// A página voltou depois de um tempo parada: confere na hora, sem esperar o próximo minuto.
export function anotarUso() {
  const estavaOciosa = paginaOciosa();
  ultimoUso = Date.now();
  if (estavaOciosa) conferir();
}

export function lerPosicoes() {
  if (!acervo.meta) throw erroHttp(503, 'Ainda baixando os dados.');
  return acervo.meta.posicoes;
}

export function dadosDaRota(rota) {
  if (!POSICOES.includes(rota)) throw erroHttp(400, 'Rota inválida.');
  if (!acervo.base || !acervo.meta) throw erroHttp(503, 'Ainda baixando os dados.');
  if (!rotaEmDia(rota)) {
    rotaPedida = rota;
    atualizar();
  }
  const dados = acervo.rotas[rota];
  if (!dados) throw erroHttp(503, `Baixando os dados de ${NOME_DA_ROTA[rota]}. Leva alguns segundos…`);
  return { champs: acervo.base.champs, posicoes: acervo.meta.posicoes, ...dados, rota };
}

// Resumo do download para a página.
export function lerSituacao() {
  const { base, meta, rotas, progresso, erro } = acervo;
  const daRota = rota => {
    const { em, versao, falhas } = rotas[rota];
    return [rota, { em, versao, falhas }];
  };
  return {
    pronto: !!(base && meta),
    patch: base?.patch,
    progresso,
    erro,
    rotas: Object.fromEntries(POSICOES.filter(rota => rotas[rota]).map(daRota)),
  };
}
