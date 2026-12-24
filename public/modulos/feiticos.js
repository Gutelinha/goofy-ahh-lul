// Feitiços: escolher o par na tela e levar ao cliente, só pelo clique no botão.
import { arrumar, FEITICO, mesmoPar, porNaTecla } from '/teclas.mjs';
import { desenhar, estado } from './estado.js';
import { comMaiuscula, porcentagem } from './formatos.js';
import { imagemDoFeitico, nomeDoFeitico } from './imagens.js';
import { chamarApi, escapar, juntar } from './pagina.js';
import { pedidoDaComp } from './selecao.js';

// A escolha feita à mão vale enquanto o par existir para este campeão; senão, volta à recomendada.
function opcaoEscolhida() {
  const { feiticoEscolhido, plano } = estado;
  const opcoes = plano?.feiticos?.opcoes ?? [];
  const doCampeao = feiticoEscolhido?.idCampeao === plano?.id;
  return (doCampeao && opcoes.find(opcao => mesmoPar(opcao.ids, feiticoEscolhido.ids))) || opcoes[0];
}

const teclasConhecidas = par => arrumar(par, estado.cliente?.feiticos, estado.cliente?.teclaFlash);
// O feitiço cuja tecla perguntamos quando não dá para saber.
const feiticoEmDuvida = par => (par.includes(FEITICO.flash) ? FEITICO.flash : par[0]);
// [D, F] como vai ficar, ou null se ainda falta a resposta.
function teclasDoPar(par) {
  const conhecidas = teclasConhecidas(par);
  if (conhecidas || !estado.teclaRespondida) return conhecidas;
  return porNaTecla(par, feiticoEmDuvida(par), estado.teclaRespondida);
}

function perguntaDaTecla(par) {
  const botoes = ['D', 'F'].map(
    tecla =>
      `<button type="button" data-tecla="${tecla}" aria-pressed="${tecla === estado.teclaRespondida}">${tecla}</button>`,
  );
  return juntar(
    `<span id="tTecla">${nomeDoFeitico(feiticoEmDuvida(par))} no</span>`,
    `<div class="seg" role="group" aria-labelledby="tTecla">${juntar(botoes)}</div>`,
  );
}

function botaoDeUsar({ ids, recomendada }) {
  const teclas = teclasDoPar(ids);
  const jaEsta = mesmoPar(ids, estado.cliente?.feiticos);
  const troca = mesmoPar(estado.trocaDeFeiticos?.ids, ids) ? estado.trocaDeFeiticos : null;
  let texto = recomendada ? 'Usar feitiço recomendado' : 'Usar estes feitiços';
  if (jaEsta) texto = 'Já está assim';
  if (troca?.indo) texto = 'Trocando…';
  return juntar(
    '<div class="usar">',
    !teclasConhecidas(ids) && perguntaDaTecla(ids),
    teclas &&
      `<span class="teclas"><kbd>D</kbd> ${nomeDoFeitico(teclas[0])} · <kbd>F</kbd> ${nomeDoFeitico(teclas[1])}</span>`,
    ` <button type="button" class="btn" data-usar-feiticos ${jaEsta || !teclas || troca?.indo ? 'disabled' : ''}>${texto}</button></div>`,
    troca?.mensagem && !jaEsta && `<p class="ruim" role="alert">${escapar(troca.mensagem)}</p>`,
  );
}

function botaoDaOpcao(opcao, escolhida) {
  const { ids, para, recomendada, txt, uso } = opcao;
  const quantos = para
    ? `${porcentagem(uso)} levam ${nomeDoFeitico(para)}`
    : `par mais usado: ${porcentagem(uso)}`;
  return juntar(
    `<button type="button" data-feitico="${ids.join()}" aria-pressed="${opcao === escolhida}">`,
    `<span class="dois">${juntar(ids.map(imagemDoFeitico))}</span><span><b>${ids.map(nomeDoFeitico).join(' e ')}</b>`,
    recomendada && '<span class="imp">Recomendado</span> · ',
    `<span class="num">${quantos}</span>`,
    txt && `<br>${escapar(comMaiuscula(txt))}`,
    '</span></button>',
  );
}

export function blocoDeFeiticos(opcoes) {
  const escolhida = opcaoEscolhida();
  return juntar(
    `<div class="caixa"><div class="cab-acao"><h3>Feitiços</h3>${estado.aoVivo ? botaoDeUsar(escolhida) : ''}</div>`,
    '<div class="opcoes" role="group" aria-label="Opções de feitiços">',
    opcoes.map(opcao => botaoDaOpcao(opcao, escolhida)),
    '</div></div>',
  );
}

export function escolherFeiticos(ids) {
  estado.feiticoEscolhido = { idCampeao: estado.plano.id, ids };
}

export async function usarFeiticos() {
  const { ids } = opcaoEscolhida();
  const feiticos = teclasDoPar(ids);
  if (estado.trocaDeFeiticos?.indo || !estado.aoVivo || !feiticos) return;
  estado.trocaDeFeiticos = { ids, indo: true };
  desenhar();
  try {
    const pedido = { ...pedidoDaComp(), id: estado.plano.id, forcada: estado.rotaForcada, feiticos };
    const resposta = await chamarApi('feiticos', pedido);
    estado.trocaDeFeiticos = null;
    if (estado.cliente) estado.cliente.feiticos = resposta.feiticos;
  } catch (erro) {
    estado.trocaDeFeiticos = { ids, mensagem: `Não deu: ${erro.message}` };
  }
  desenhar();
}
