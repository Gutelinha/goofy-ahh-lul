// Cliente do servidor público (MCP) do OP.GG: gratuito e sem chave.
import { setTimeout as esperar } from 'node:timers/promises';

const URL_OPGG = 'https://mcp-api.op.gg/mcp';
const TENTATIVAS = 3;
const LIMITE_MS = 15_000;
let ultimoId = 0;

async function chamar(nome, argumentos) {
  const resposta = await fetch(URL_OPGG, {
    method: 'POST',
    signal: AbortSignal.timeout(LIMITE_MS),
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: ++ultimoId,
      method: 'tools/call',
      params: { name: nome, arguments: argumentos },
    }),
  });
  if (!resposta.ok) throw new Error(`OP.GG respondeu ${resposta.status}`);
  const { result: resultado, error: erro } = await resposta.json();
  if (erro || resultado?.isError) {
    const mensagem = erro?.message ?? resultado.content?.[0]?.text ?? 'erro';
    throw new Error('OP.GG: ' + mensagem.slice(0, 200));
  }
  return resultado.content.map(parte => parte.text).join('\n');
}

export async function chamarFerramenta(nome, argumentos) {
  let ultimoErro;
  for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa++) {
    try {
      return await chamar(nome, argumentos);
    } catch (erro) {
      ultimoErro = erro;
      await esperar(500 * tentativa);
    }
  }
  throw ultimoErro;
}

export const nomeNoOpgg = nome => nome.toUpperCase().replace(/[&'.]/g, '').trim().replace(/\s+/g, '_');

const CONSTANTES = { null: null, none: null, true: true, false: false };

// Várias ferramentas respondem em formato compacto: "class X: a,b" + "X(1,"y",[...])".
export function lerCompacto(resposta) {
  const camposPorClasse = {};
  for (const [, classe, campos] of resposta.matchAll(/^class (\w+): (.*)$/gm)) {
    camposPorClasse[classe] = campos.split(',').map(campo => campo.trim());
  }
  const texto = resposta.slice(resposta.search(/^\w+\(/m));
  let posicao = 0;

  const pularEspacos = () => {
    while (/\s/.test(texto[posicao] ?? '')) posicao++;
  };

  function lerLista(fim) {
    const valores = [];
    posicao++;
    for (;;) {
      pularEspacos();
      const atual = texto[posicao];
      if (atual === undefined) throw new Error('resposta do OP.GG incompleta');
      if (atual === fim) {
        posicao++;
        return valores;
      }
      if (atual === ',') posicao++;
      else valores.push(lerValor());
    }
  }

  function lerTexto() {
    let fim = posicao + 1;
    while (texto[fim] !== '"') {
      if (texto[fim] === undefined) throw new Error('texto sem fim');
      fim += texto[fim] === '\\' ? 2 : 1;
    }
    const valor = JSON.parse(texto.slice(posicao, fim + 1));
    posicao = fim + 1;
    return valor;
  }

  function lerValor() {
    pularEspacos();
    if (texto[posicao] === '[') return lerLista(']');
    if (texto[posicao] === '"') return lerTexto();

    const palavra = /^[\w.+-]+/.exec(texto.slice(posicao, posicao + 80))?.[0];
    if (!palavra) throw new Error('formato inesperado do OP.GG: ' + texto.slice(posicao, posicao + 30));
    posicao += palavra.length;
    if (texto[posicao] === '(') {
      const valores = lerLista(')');
      const campos = camposPorClasse[palavra] ?? [];
      return Object.fromEntries(campos.map((campo, indice) => [campo, valores[indice]]));
    }
    const minuscula = palavra.toLowerCase();
    return Object.hasOwn(CONSTANTES, minuscula) ? CONSTANTES[minuscula] : Number(palavra);
  }

  return lerValor();
}
