// Leva o conjunto de itens à loja do jogo, só pelo clique no botão.
// Vale também no modo manual; só precisa do cliente aberto. Mudou a comp, mudou o plano: o botão oferece atualizar.
import { desenhar, estado } from './estado.js';
import { chamarApi, escapar } from './pagina.js';
import { pedidoDaComp } from './selecao.js';

const envioAtual = () => (estado.envioDeItens?.plano === estado.plano ? estado.envioDeItens : null);

function textoDoBotao(envio) {
  if (envio?.indo) return 'Enviando…';
  if (envio?.ok) return 'Itens na loja';
  const { envioDeItens: ultimo, plano } = estado;
  return ultimo?.ok && ultimo.plano.id === plano.id ? 'Atualizar itens na loja' : 'Levar itens para a loja';
}
export function botaoDeItens() {
  const envio = envioAtual();
  return `<button type="button" class="btn grande" data-conjunto ${envio?.indo ? 'disabled' : ''}>${textoDoBotao(envio)}</button>`;
}
export function recadoDeItens() {
  const envio = envioAtual();
  const falhou = envio && !envio.ok && !envio.indo;
  return `<span role="status" class="${falhou ? 'ruim' : 'fraco'}">${escapar(envio?.mensagem)}</span>`;
}

export async function levarItens() {
  if (estado.envioDeItens?.indo) return;
  const { plano } = estado;
  estado.envioDeItens = { plano, indo: true };
  desenhar();
  try {
    const { titulo, acao } = await chamarApi('conjunto', { ...pedidoDaComp(), id: plano.id });
    const mensagem = `"${titulo}" ${acao}. No jogo, abra a loja e a aba Arsenais.`;
    estado.envioDeItens = { plano, ok: true, mensagem };
  } catch (erro) {
    estado.envioDeItens = { plano, mensagem: `Não deu: ${erro.message}` };
  }
  desenhar();
}
