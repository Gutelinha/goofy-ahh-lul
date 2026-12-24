// Rota principal, trio de campeões por rota, tecla do Flash e quando abrir a tela, em dados/preferencias.json.
import path from 'node:path';
import { criarFila, gravarJson, lerJson } from './arquivos.mjs';
import { erroHttp } from './erros.mjs';
import { POSICOES } from './rotas.mjs';

const ARQUIVO = path.join(import.meta.dirname, '..', 'dados', 'preferencias.json');
const TAMANHO_DO_TRIO = 3;
const TECLAS = ['D', 'F'];

export const trioValido = (preferencia, daRota) => {
  const trio = preferencia?.trio;
  return (
    Array.isArray(trio) &&
    trio.length === TAMANHO_DO_TRIO &&
    new Set(trio).size === TAMANHO_DO_TRIO &&
    trio.every(id => Number.isInteger(id) && daRota[id])
  );
};

// Sem escolha salva: os três da rota com mais maestria (ou os mais jogados), com o modo desligado.
export function sugerirTrio(daRota, maestria = {}) {
  const pontos = id => maestria[id] ?? 0;
  const trio = Object.keys(daRota)
    .map(Number)
    .filter(id => daRota[id].role_rate >= 0.5)
    .sort((a, b) => pontos(b) - pontos(a) || daRota[b].play - daRota[a].play)
    .slice(0, TAMANHO_DO_TRIO);
  return { trio, usar: false };
}

// Aceita o arquivo de qualquer versão e só deixa passar o que vale.
// flash: a tecla que a pessoa escolheu nos ajustes; flashVisto: a última em que ela apareceu na seleção.
export function migrar(salvas) {
  const preferencias = { principal: null, rotas: {} };
  if (Array.isArray(salvas?.trio)) {
    // A primeira versão guardava só o trio de suporte.
    preferencias.principal = 'support';
    preferencias.rotas.support = { trio: salvas.trio, usar: !!salvas.usar };
  } else {
    if (POSICOES.includes(salvas?.principal)) preferencias.principal = salvas.principal;
    preferencias.rotas = salvas?.rotas ?? {};
  }
  if (TECLAS.includes(salvas?.flash)) preferencias.flash = salvas.flash;
  if (TECLAS.includes(salvas?.flashVisto)) preferencias.flashVisto = salvas.flashVisto;
  if (salvas?.abrirNaPartida === false) preferencias.abrirNaPartida = false;
  return preferencias;
}

const abrir = async () => migrar(await lerJson(ARQUIVO));

export const lerPrincipal = async () => (await abrir()).principal;
export const querAbrirNaPartida = async () => (await abrir()).abrirNaPartida !== false;
export async function lerTeclaDoFlash() {
  const { flash, flashVisto } = await abrir();
  return flash ?? flashVisto ?? null;
}

export async function ler(posicoes, maestria, rotaPadrao) {
  const salvas = await abrir();
  const daRota = rota => {
    const salva = salvas.rotas[rota];
    if (!trioValido(salva, posicoes[rota])) return sugerirTrio(posicoes[rota], maestria);
    return { trio: salva.trio, usar: !!salva.usar };
  };
  return {
    principal: salvas.principal ?? rotaPadrao ?? 'support',
    escolhida: !!salvas.principal,
    flash: salvas.flash ?? null,
    flashVisto: salvas.flashVisto ?? null,
    abrirNaPartida: salvas.abrirNaPartida !== false,
    rotas: Object.fromEntries(POSICOES.map(rota => [rota, daRota(rota)])),
  };
}

const enfileirar = criarFila();
const alterar = mudar =>
  enfileirar(async () => {
    const preferencias = await abrir();
    mudar(preferencias);
    await gravarJson(ARQUIVO, preferencias);
    return { ok: true };
  });

// Chamada a cada leitura da seleção: só grava quando a tecla muda.
export async function anotarTeclaDoFlash(tecla) {
  if (!tecla || (await abrir()).flashVisto === tecla) return;
  await alterar(preferencias => {
    preferencias.flashVisto = tecla;
  });
}

// mudancas: só os campos que a pessoa mexeu.
export function salvar(mudancas, posicoes) {
  const { principal, rota, trio, usar, flash, abrirNaPartida } = mudancas;
  if (principal !== undefined && !POSICOES.includes(principal)) throw erroHttp(400, 'Rota inválida.');
  if (trio !== undefined && (!POSICOES.includes(rota) || !trioValido(mudancas, posicoes[rota]))) {
    throw erroHttp(400, 'Escolha três campeões diferentes dessa rota.');
  }
  if (flash !== undefined && flash !== null && !TECLAS.includes(flash)) {
    throw erroHttp(400, 'Escolha D ou F.');
  }

  return alterar(preferencias => {
    if (principal) preferencias.principal = principal;
    if (trio) preferencias.rotas[rota] = { trio, usar: !!usar };
    if (flash) preferencias.flash = flash;
    if (flash === null) delete preferencias.flash;
    if (typeof abrirNaPartida === 'boolean') preferencias.abrirNaPartida = abrirNaPartida;
  });
}
