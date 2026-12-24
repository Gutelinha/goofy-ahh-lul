// Aceite da partida encontrada, na tela de espera ou na barra do topo.
import { PARTIDA_ENCONTRADA } from '/fases.mjs';
import { desenhar, estado } from './estado.js';
import { chamarApi, escapar } from './pagina.js';

const RESPOSTA_DADA = {
  aceita: 'Você aceitou. Esperando os outros jogadores.',
  recusada: 'Você recusou esta partida no cliente.',
  acabou: 'O tempo para aceitar acabou.',
};

export const textoDoAceite = () =>
  RESPOSTA_DADA[estado.cliente.aceite] ?? estado.aceite?.mensagem ?? 'Aceite por aqui ou no cliente do LoL.';

export function botaoDeAceite() {
  if (RESPOSTA_DADA[estado.cliente.aceite]) return '';
  const indo = estado.aceite?.indo;
  return `<button type="button" class="btn pri" data-aceitar ${indo ? 'disabled' : ''}>${indo ? 'Aceitando…' : 'Aceitar'}</button>`;
}

export const barraDeAceite = () =>
  `<span><strong>Partida encontrada</strong> ${escapar(textoDoAceite())}</span>${botaoDeAceite()}`;

export async function aceitarPartida() {
  if (estado.aceite?.indo) return;
  estado.aceite = { indo: true };
  desenhar();
  try {
    const { aceite } = await chamarApi('aceitar', {});
    estado.aceite = null;
    if (estado.cliente.fase === PARTIDA_ENCONTRADA) estado.cliente.aceite = aceite;
  } catch (erro) {
    estado.aceite = { mensagem: erro.message };
  }
  desenhar();
}
