// A coluna da esquerda: bans sugeridos, melhores picks, alertas e a comparação das duplas.
import { ehRotaDeBaixo, NOME_DA_ROTA } from '/rotas.mjs';
import { estado, meuCampeao, picksDoTrio, picksVisiveis, planoAberto, temCampeao } from './estado.js';
import {
  arredondaParaZero,
  comMaiuscula,
  comSinal,
  corDoSinal,
  milhar,
  porcentagem,
  POUCOS_JOGOS,
} from './formatos.js';
import {
  arteDoCampeao,
  existeCampeao,
  imagemDoFeitico,
  imagemDoItem,
  nomeDoCampeao,
  retrato,
} from './imagens.js';
import { $, escapar, juntar, preencher, recolhido } from './pagina.js';

const MELHORES = 3;
const LISTA_COMPLETA = 10;
const ALERTAS_RESUMIDOS = 3;
const EMPATE = 0.5;

// ---------- Bans sugeridos

const linhaDeBan = (id, detalhe) =>
  `<div class="linha">${retrato(id)}<span><b>${nomeDoCampeao(id)}</b><small class="num">você vence${detalhe}</small></span></div>`;

function banDoTrio({ id, contra }) {
  const taxas = contra
    .filter(confronto => confronto.wr != null)
    .map(confronto => `${nomeDoCampeao(confronto.id)} ${porcentagem(confronto.wr)}`);
  return linhaDeBan(id, `: ${taxas.join(' · ')}`);
}
const banDoFoco = ({ id, wr, jogos }) => linhaDeBan(id, ` ${porcentagem(wr)} em ${milhar(jogos)} jogos`);

// Sobem durante os bans. Com o trio ligado, protegem os três; senão, o campeão em foco.
export function desenharBansSugeridos() {
  const { banindo, bansDoTrio, foco, modo, plano, usarTrio } = estado;
  const temDoTrio = usarTrio && bansDoTrio.length > 0;
  const temDoFoco = plano?.bans?.length > 0 && plano.id === foco;
  const mostrar = banindo ? temDoTrio || temDoFoco : temDoTrio && modo === 'manual';
  $('bansSug').hidden = !mostrar;
  $('bansSug').classList.toggle('fim', !banindo);
  if (!mostrar) return;
  const doFoco = () => `${planoAberto() ? 'para' : 'se você for de'} ${nomeDoCampeao(plano.id)}`;
  preencher(
    $('bansSug'),
    juntar(
      `<div class="painel-cab"><h2>Bans sugeridos</h2><span>${temDoTrio ? 'para os seus 3' : doFoco()}</span></div>`,
      temDoTrio ? bansDoTrio.map(banDoTrio) : plano.bans.map(banDoFoco),
    ),
  );
}

// ---------- Melhores picks

const nomeDoRival = () => nomeDoCampeao(estado.comp.inimigos[estado.rota]);
const ehConfronto = parte => parte.tipo === 'matchup';
const temNumeros = parte => ehConfronto(parte) || parte.tipo === 'sinergia';

// Uma linha: o que é, o número e quanto soma. O sinal nunca vai só na cor; o que arredonda para zero não informa nada.
function linhaDeMotivo(rotulo, valor, pontos, explicacao) {
  const soma =
    pontos == null || arredondaParaZero(pontos)
      ? ''
      : ` <em class="${corDoSinal(pontos)}">${comSinal(pontos)}</em>`;
  return `<span class="motivo" title="${explicacao}"><span>${rotulo}</span><span class="num">${valor}${soma}</span></span>`;
}

function motivoDaParte(parte) {
  if (temNumeros(parte)) {
    if (!parte.jogos) return '';
    const rotulo = ehConfronto(parte) ? `Contra ${nomeDoRival()}` : `Com ${nomeDoCampeao(parte.com)}`;
    const valor = parte.jogos < POUCOS_JOGOS ? '<small>poucos jogos</small>' : porcentagem(parte.wr);
    const explicacao = `${milhar(parte.jogos)} jogos. O sinal compara com o esperado pela força dos dois campeões.`;
    return linhaDeMotivo(rotulo, valor, parte.pp, explicacao);
  }
  if (arredondaParaZero(parte.pp)) return '';
  if (parte.tipo === 'maestria') {
    return linhaDeMotivo('Sua maestria', '', parte.pp, `${milhar(parte.pontos)} pontos`);
  }
  const rotulo = escapar(comMaiuscula(parte.motivos.join('; ')));
  return linhaDeMotivo(rotulo, '', parte.pp, 'Estimativa deste app pela comp');
}

const motivosDoPick = pick =>
  juntar(
    '<span class="motivos">',
    linhaDeMotivo('Vitória', porcentagem(pick.wr), null, `${milhar(pick.jogos)} jogos`),
    pick.partes.map(motivoDaParte),
    '</span>',
  );

// Na lista curta, só o que mais decide.
function resumoDoPick(pick) {
  const comAmostra = pick.partes.filter(parte => temNumeros(parte) && parte.jogos >= POUCOS_JOGOS);
  if (comAmostra.length) {
    const quem = parte =>
      ehConfronto(parte) ? `contra ${nomeDoRival()}` : `com ${nomeDoCampeao(parte.com)}`;
    return comAmostra.map(parte => `${quem(parte)} ${porcentagem(parte.wr)}`).join(' · ');
  }
  const maestria = pick.partes.find(parte => parte.tipo === 'maestria');
  return `vitória ${porcentagem(pick.wr)}${maestria ? ` · maestria ${milhar(maestria.pontos)}` : ''}`;
}

const notaDoPick = ({ nota }) => `<span class="valor num ${corDoSinal(nota)}">${comSinal(nota)}</span>`;

function cartaoDoPick(pick, indice) {
  const ordem = indice ? `${indice + 1}ª opção` : 'Melhor opção';
  return juntar(
    `<button type="button" class="cartao" data-pick="${pick.id}"><span class="capa">${arteDoCampeao(pick.id)}`,
    `<span class="capa-txt"><span><small>${ordem}</small><b>${nomeDoCampeao(pick.id)}</b></span>`,
    `<span class="nota-pick"><small>nota</small>${notaDoPick(pick)}</span></span></span>`,
    motivosDoPick(pick),
    '<span class="ver">Ver runas e itens</span></button>',
  );
}

function linhaDoPick(pick) {
  const emFoco = planoAberto() && pick.id === estado.foco;
  return juntar(
    `<button type="button" class="pick" data-pick="${pick.id}" aria-pressed="${emFoco}">${retrato(pick.id)}`,
    `<span><b>${nomeDoCampeao(pick.id)}</b><span class="num">${resumoDoPick(pick)}</span></span>`,
    notaDoPick(pick),
    emFoco && motivosDoPick(pick),
    '</button>',
  );
}

// Dos seus três, os que não dá para pegar, com o motivo.
function porqueEstaFora(id) {
  const { aliados, bans, inimigos } = estado.comp;
  if (bans.includes(id)) return 'banido';
  if (Object.values(inimigos).includes(id)) return 'com o time inimigo';
  if (Object.values(aliados).includes(id)) return 'com um aliado';
  return `sem dados de ${NOME_DA_ROTA[estado.rota]} neste patch`;
}
const linhaDeFora = id =>
  `<div class="pick fora">${retrato(id)}<span><b>${nomeDoCampeao(id)}</b>${porqueEstaFora(id)}</span></div>`;

function cabecalhoDosPicks(soDoTrio, escolhendo) {
  let titulo = `Melhores de ${NOME_DA_ROTA[estado.rota]}`;
  if (temCampeao(estado.comp)) titulo = 'Melhores para esta partida';
  if (soDoTrio) titulo = 'Qual dos seus 3 pegar';
  let ajuda = 'nota';
  if (escolhendo) {
    ajuda = estado.aoVivo ? 'Escolha no cliente e o plano abre aqui' : 'Clique em um para ver o plano';
  }
  if (escolhendo && !estado.picks.length) ajuda = '';
  return `<div class="painel-cab"><h2>${titulo}</h2><span>${ajuda}</span></div>`;
}

const aviso = texto => `<p class="aviso-picks">${texto}</p>`;
function avisosDosPicks(doTrio, semTrioLivre) {
  const { analisado, erroDosPicks, picks, usarTrio } = estado;
  const avisos = [];
  if (erroDosPicks) avisos.push(`<p class="aviso-picks" role="status">${escapar(erroDosPicks)}</p>`);
  else if (!picks.length) avisos.push(aviso(analisado ? 'Nenhum campeão com esses filtros.' : 'Calculando…'));

  if (semTrioLivre) avisos.push(aviso('Nenhum dos seus 3 está livre. Melhores alternativas:'));
  else if (usarTrio && doTrio.length > 1 && doTrio[0].nota - doTrio[1].nota < EMPATE) {
    const [primeiro, segundo] = doTrio.map(pick => nomeDoCampeao(pick.id));
    avisos.push(
      aviso(`${primeiro} e ${segundo} estão praticamente empatados: vá com quem você se sente melhor.`),
    );
  }
  return avisos;
}

const COMO_LER =
  '<p>A nota é quantos pontos o pick fica acima (+) ou abaixo (−) de um pick médio. Vitórias são estatística do OP.GG, Esmeralda ou superior; o sinal ao lado compara com o esperado pela força dos campeões. Comp e maestria são estimativas deste app.</p>';
function rodapeDosPicks(total) {
  const { verMaisPicks } = estado;
  const texto = verMaisPicks ? 'Ver menos' : `Ver mais ${Math.min(LISTA_COMPLETA, total) - MELHORES}`;
  return juntar(
    '<div class="pe">',
    recolhido('ler', 'Como ler estes números', COMO_LER, 'ler'),
    total > MELHORES &&
      `<button type="button" class="btn" data-mais-picks aria-expanded="${verMaisPicks}">${texto}</button>`,
    '</div>',
  );
}

function listaDePicks() {
  const { foco, picks, trio, usarTrio, verMaisPicks } = estado;
  const escolhendo = !planoAberto();
  const doTrio = usarTrio ? picksDoTrio() : picks;
  const semTrioLivre = usarTrio && !doTrio.length && picks.length > 0;
  const todos = picksVisiveis();
  const mostrados = todos.slice(0, verMaisPicks ? LISTA_COMPLETA : MELHORES);
  const emFoco = picks.find(pick => pick.id === foco);
  if (!escolhendo && emFoco && !mostrados.includes(emFoco)) mostrados.push(emFoco);

  const cartoes = escolhendo ? mostrados.slice(0, MELHORES) : [];
  const linhas = escolhendo ? mostrados.slice(MELHORES) : mostrados;
  const estaLivre = id => doTrio.some(pick => pick.id === id);
  const foraDoTrio = usarTrio && picks.length ? trio.filter(id => existeCampeao(id) && !estaLivre(id)) : [];
  const lista = juntar(linhas.map(linhaDoPick), foraDoTrio.map(linhaDeFora));
  return juntar(
    cabecalhoDosPicks(usarTrio && !semTrioLivre, escolhendo),
    avisosDosPicks(doTrio, semTrioLivre),
    cartoes.length > 0 && `<div class="cartoes">${juntar(cartoes.map(cartaoDoPick))}</div>`,
    lista && `<div class="lista-picks">${lista}</div>`,
    picks.length > 0 && rodapeDosPicks(todos.length),
  );
}

function avisoDeTravado(id) {
  const { verOutrasOpcoes } = estado;
  const texto = verOutrasOpcoes ? 'Esconder' : 'Ver outras opções';
  return `<div class="travou">${retrato(id)}<b>Você travou ${nomeDoCampeao(id)}</b><button type="button" class="btn txt" data-outras aria-expanded="${verOutrasOpcoes}">${texto}</button></div>`;
}

export function desenharPicks() {
  const travei = estado.travado && meuCampeao();
  preencher(
    $('picks'),
    juntar(travei && avisoDeTravado(travei), (!travei || estado.verOutrasOpcoes) && listaDePicks()),
  );
}

// ---------- Alertas

const respostaDoAlerta = ({ feitico, item, txt }) =>
  `<span>${feitico ? imagemDoFeitico(feitico) : imagemDoItem(item)}${escapar(comMaiuscula(txt))}</span>`;

function cartaoDeAlerta({ champ, faz, respostas, plano }, completo) {
  const mostrarPlano = plano && (completo || !respostas.length);
  return juntar(
    `<div class="alerta">${retrato(champ)}<div><strong>${nomeDoCampeao(champ)}</strong>`,
    `<p>${escapar(comMaiuscula(faz))}</p>`,
    respostas.length > 0 && `<div class="resp">${juntar(respostas.map(respostaDoAlerta))}</div>`,
    mostrarPlano && `<p class="dica-plano">${escapar(plano)}</p>`,
    '</div></div>',
  );
}

function botaoDeMaisAlertas(total) {
  const { verMaisAlertas } = estado;
  let texto = total > ALERTAS_RESUMIDOS ? `Ver todos (${total})` : 'Ver detalhes';
  if (verMaisAlertas) texto = 'Ver menos';
  return `<div class="pe"><button type="button" class="btn" data-mais-alertas aria-expanded="${verMaisAlertas}">${texto}</button></div>`;
}

export function desenharAlertas() {
  const alertas = (planoAberto() ? estado.plano?.alertas : estado.alertasGerais) ?? [];
  const completo = estado.verMaisAlertas || estado.travado;
  const mostrados = completo ? alertas : alertas.slice(0, ALERTAS_RESUMIDOS);
  $('alertas').hidden = !alertas.length;
  preencher(
    $('alertas'),
    juntar(
      '<div class="painel-cab"><h2>Cuidado com</h2></div>',
      `<div class="alertas">${juntar(mostrados.map(alerta => cartaoDeAlerta(alerta, completo)))}</div>`,
      alertas.length > 0 && !estado.travado && botaoDeMaisAlertas(alertas.length),
    ),
  );
}

// ---------- Sua dupla contra a deles

const FAVORITOS = {
  nos: { classe: 'bom', texto: 'Vocês são favoritos' },
  eles: { classe: 'ruim', texto: 'Eles são favoritos' },
  igual: { classe: '', texto: 'Dupla equilibrada' },
};
const COMECO = {
  nos: 'começo favorável a vocês',
  eles: 'começo favorável a eles',
  igual: 'começo equilibrado',
};

function notaDaDupla({ veredito, nos }) {
  if (veredito) {
    const quem = ehRotaDeBaixo(estado.rota) ? '2 contra 2' : 'da dupla';
    return `Estimativa ${quem} · ${COMECO[veredito.comeco]}`;
  }
  return nos.includes(null)
    ? 'Escolha a sua dupla completa para comparar.'
    : 'Poucos jogos desta dupla para estimar quem leva vantagem.';
}

export function desenharDupla() {
  const dupla = planoAberto() ? estado.plano?.dupla : null;
  $('dupla').hidden = !dupla;
  if (!dupla) return;
  const { veredito, conclusao } = dupla;
  const { classe, texto } = FAVORITOS[veredito?.lado] ?? {};
  const retratos = ids => juntar(ids.map(id => (id ? retrato(id) : '<i class="falta">?</i>')));
  const resultado = veredito
    ? `${texto} <span class="num ${classe}">${porcentagem(veredito.valor)}</span>`
    : 'Sua dupla contra a deles';
  preencher(
    $('dupla'),
    juntar(
      `<div class="vs"><span>${retratos(dupla.nos)}</span><b>${resultado}</b><span>${retratos(dupla.eles)}</span></div>`,
      veredito &&
        `<div class="placar" aria-hidden="true"><i class="${classe}" style="width:${veredito.valor * 100}%"></i><i style="flex:1"></i></div>`,
      `<p class="nota" ${veredito ? '' : 'style="margin-top:8px"'}>${notaDaDupla(dupla)}</p>`,
      conclusao && `<p class="conclusao">${escapar(conclusao)}</p>`,
    ),
  );
}
