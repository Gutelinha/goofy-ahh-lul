// Leva a página de runas ao cliente, só pelo clique no botão.
import { desenhar, estado } from './estado.js';
import { chamarApi, escapar } from './pagina.js';

// A opção escolhida com as trocas que a pessoa aceitou.
export function paginaEscolhida() {
  const { opcaoDeRunas, plano, trocasDeRunas } = estado;
  const opcao = plano.runas[opcaoDeRunas];
  return { ...opcao, perks: opcao.perks.map((runa, indice) => trocasDeRunas[indice] ?? runa) };
}
const chaveDaPagina = () =>
  estado.plano?.runas.length ? JSON.stringify([estado.plano.id, paginaEscolhida().perks]) : '';

// O último envio, se ainda for desta página.
export const aplicacaoAtual = () =>
  estado.aplicacaoDeRunas?.chave === chaveDaPagina() ? estado.aplicacaoDeRunas : null;

export function botaoDeRunas(aplicacao) {
  let texto = 'Aplicar runas';
  if (aplicacao?.ok) texto = 'Runas aplicadas';
  if (aplicacao?.indo) texto = 'Aplicando…';
  return `<button type="button" class="btn pri" data-aplicar ${aplicacao?.indo ? 'disabled' : ''}>${texto}</button>`;
}
export function recadoDeRunas(aplicacao) {
  const falhou = aplicacao && !aplicacao.ok && !aplicacao.indo;
  return `<span role="status" class="${falhou ? 'ruim' : 'fraco'}">${escapar(aplicacao?.mensagem)}</span>`;
}

export async function aplicarRunas() {
  if (estado.aplicacaoDeRunas?.indo) return;
  const chave = chaveDaPagina();
  const { principal, secundaria, perks } = paginaEscolhida();
  const { nome } = estado.base.champs[estado.plano.id];
  estado.aplicacaoDeRunas = { chave, indo: true };
  desenhar();
  try {
    const { acao } = await chamarApi('runas', { nome, principal, secundaria, perks });
    estado.aplicacaoDeRunas = { chave, ok: true, mensagem: `Página ${acao} e selecionada no cliente.` };
  } catch (erro) {
    estado.aplicacaoDeRunas = { chave, mensagem: `Não deu: ${erro.message}` };
  }
  desenhar();
}

export function trocarRuna(indiceDoAjuste) {
  const { opcaoDeRunas, plano, trocasDeRunas } = estado;
  const { indice, para } = plano.runas[opcaoDeRunas].ajustes[indiceDoAjuste];
  if (trocasDeRunas[indice] === para) delete trocasDeRunas[indice];
  else trocasDeRunas[indice] = para;
}
