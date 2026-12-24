// Janela de busca de campeão: preenche uma vaga da comp, um ban ou um dos seus três.
import { estado } from './estado.js';
import { retrato } from './imagens.js';
import { $, escapar, juntar } from './pagina.js';
import { analisarComp, guardarTrio } from './selecao.js';

const TIRAR = 0; // no lugar do id do campeão: esvazia a vaga

// O que a escolha preenche: { lado, posicao }, { indiceDoTrio } ou {} para ban.
let alvo = null;
const escolhendoTrio = () => alvo.indiceDoTrio != null;

const simplificar = texto => texto.normalize('NFD').replace(/[^\w]/g, '').toLowerCase();

export function abrirBusca(novoAlvo) {
  alvo = novoAlvo;
  $('busca').value = '';
  desenharGrade();
  $('dlg').showModal();
  $('busca').focus();
}

// Por que este campeão não pode ser escolhido; vazio quando pode.
function motivoDoImpedimento(id) {
  const { base, comp, rota, trio } = estado;
  if (escolhendoTrio()) {
    if (trio.includes(id)) return 'já é dos seus 3';
    return base.porPosicao?.[rota]?.includes(id) ? '' : 'sem dados na rota';
  }
  if (comp.bans.includes(id)) return 'banido';
  if (Object.values(comp.aliados).includes(id)) return 'no seu time';
  return Object.values(comp.inimigos).includes(id) ? 'no time inimigo' : '';
}

// De A a Z; com busca, quem começa pelo texto vem antes. Vale o nome em português ou em inglês.
function encontrarCampeoes(texto) {
  const nomes = ({ en: emIngles, nome }) => [simplificar(nome), simplificar(emIngles)];
  const contem = campeao => nomes(campeao).some(nome => nome.includes(texto));
  const comeca = campeao => nomes(campeao).some(nome => nome.startsWith(texto));
  return Object.values(estado.base.champs)
    .filter(contem)
    .sort(
      (campeaoA, campeaoB) =>
        comeca(campeaoB) - comeca(campeaoA) || campeaoA.nome.localeCompare(campeaoB.nome, 'pt-BR'),
    );
}

// Quem não pode ser escolhido aparece apagado, com o motivo.
function desenharGrade() {
  const texto = simplificar($('busca').value);
  const campeoes = encontrarCampeoes(texto);
  const primeiro = texto ? campeoes.find(({ id }) => !motivoDoImpedimento(id)) : null;
  const vagaOcupada = !!alvo.posicao && !!estado.comp[alvo.lado][alvo.posicao];
  const botoes = campeoes.map(campeao => {
    const motivo = motivoDoImpedimento(campeao.id);
    return juntar(
      `<button type="button" class="${campeao === primeiro ? 'pr' : ''}" data-escolha="${campeao.id}" ${motivo ? 'disabled' : ''}>`,
      `${retrato(campeao.id)}${escapar(campeao.nome)}${motivo ? `<small>${motivo}</small>` : ''}</button>`,
    );
  });
  const grade = juntar(
    vagaOcupada && `<button type="button" data-escolha="${TIRAR}"><span class="vazio">×</span>Tirar</button>`,
    botoes,
  );
  $('grade').innerHTML = grade || '<p class="fraco">Nenhum campeão com esse nome.</p>';
}

function preencherAlvo(id) {
  const { comp, trio } = estado;
  if (escolhendoTrio()) {
    estado.trio = trio.with(alvo.indiceDoTrio, id);
    estado.focoManual = false;
    guardarTrio();
  } else if (!alvo.posicao) {
    comp.bans.push(id);
  } else if (id === TIRAR) {
    delete comp[alvo.lado][alvo.posicao];
  } else {
    comp[alvo.lado][alvo.posicao] = id;
  }
}
export function escolherCampeao(id) {
  preencherAlvo(id);
  $('dlg').close();
  analisarComp();
}

function escolherPrimeiro() {
  const primeiro = $('grade').querySelector(`[data-escolha]:not(:disabled, [data-escolha="${TIRAR}"])`);
  if (primeiro) escolherCampeao(Number(primeiro.dataset.escolha));
}

export function ligarBusca() {
  $('busca').addEventListener('input', desenharGrade);
  $('busca').addEventListener('keydown', ({ key }) => {
    if (key === 'Enter') escolherPrimeiro();
  });
}
