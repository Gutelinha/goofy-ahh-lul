// Tela de espera: o que está acontecendo fora da seleção, a rota principal e o foco do diário.
import { NOME_DA_ROTA, POSICOES } from '/rotas.mjs';
import { botaoDeAceite, textoDoAceite } from './aceite.js';
import { conselhoDoFoco, tituloDoFoco } from './diario-textos.js';
import { consultarStatus, desenhar, estado, rotaPrincipal } from './estado.js';
import { comMaiuscula, contagem, diaEHora, explicarFalha, patchCurto } from './formatos.js';
import { nomeDoCampeao, retrato } from './imagens.js';
import { $, chamarApi, escrever, juntar, preencher } from './pagina.js';

// ponto: cor da bolinha ao lado do rótulo.
const SITUACOES = {
  baixando: { ponto: 'claro', rotulo: 'Preparando' },
  erro: { ponto: 'ambar', rotulo: 'Sem dados', titulo: 'Não consegui baixar os dados' },
  encerrado: {
    ponto: '',
    rotulo: 'Programa fechado',
    titulo: 'O programa foi fechado',
    frase: 'Abra o goofy ahh lul de novo. Esta tela volta sozinha.',
  },
  fechado: {
    ponto: '',
    rotulo: 'Cliente fechado',
    titulo: 'Abra o League of Legends',
    frase: 'Esta tela muda sozinha quando a seleção começar.',
  },
  aberto: {
    ponto: 'vivo',
    rotulo: 'Cliente conectado',
    titulo: 'Tudo pronto',
    frase: 'Entre numa fila. A seleção aparece aqui sozinha.',
  },
  fila: {
    ponto: 'vivo',
    rotulo: 'Na fila',
    titulo: 'Procurando partida',
    frase: 'Confira sua rota enquanto espera.',
  },
  achada: { ponto: 'vivo', rotulo: 'Na fila', titulo: 'Partida encontrada' },
  partida: {
    ponto: 'vivo',
    rotulo: 'Em partida',
    titulo: 'Bom jogo',
    frase: 'O diário registra esta partida quando ela acabar.',
  },
  pos: {
    ponto: 'vivo',
    rotulo: 'Fim de jogo',
    titulo: 'Partida encerrada',
    frase: 'Os números entram no diário em alguns minutos.',
  },
};
const SEM_ROTA_PRINCIPAL = ['partida', 'achada', 'encerrado'];
const COM_DIARIO = ['aberto', 'fila'];

const andamento = ({ feito, total }) => `${feito} de ${total}`;

function descreverDownload(progresso, principal) {
  if (!progresso) {
    return {
      titulo: 'Preparando os dados',
      frase: 'Buscando o patch atual. Na primeira vez leva cerca de 1 minuto.',
    };
  }
  const titulo = `Baixando dados de ${NOME_DA_ROTA[principal]}`;
  if (progresso.rota === principal) return { titulo, frase: andamento(progresso) };
  return { titulo, frase: `Terminando ${NOME_DA_ROTA[progresso.rota]} antes: ${andamento(progresso)}` };
}

function descrever(situacao, progresso, principal) {
  const { titulo, frase } = SITUACOES[situacao];
  if (situacao === 'baixando') return descreverDownload(progresso, principal);
  if (situacao === 'achada') return { titulo, frase: textoDoAceite() };
  if (situacao === 'erro') {
    const motivo = comMaiuscula(explicarFalha(estado.status.erro));
    return { titulo, frase: `${motivo}. Tento de novo em 1 minuto.` };
  }
  return { titulo, frase };
}

function desenharBarra(progresso) {
  const barra = $('esperaBarra');
  barra.hidden = !progresso;
  if (!progresso) return;
  const { feito, total } = progresso;
  barra.setAttribute('aria-valuemax', total);
  barra.setAttribute('aria-valuenow', feito);
  barra.firstElementChild.style.width = `${(feito / total) * 100}%`;
}

function escolhaDaRota(principal) {
  const { escolhida } = estado.preferencias;
  const botoes = POSICOES.map(
    rota =>
      `<button type="button" data-principal="${rota}" aria-pressed="${rota === principal && !!escolhida}">${NOME_DA_ROTA[rota]}</button>`,
  );
  return juntar(
    `<h2 id="tRota">${escolhida ? 'Sua rota principal' : 'Qual é a sua rota principal?'}</h2>`,
    `<div class="seg" role="group" aria-labelledby="tRota">${juntar(botoes)}</div>`,
  );
}

function resumoDoDiario(rota) {
  const { diario } = estado;
  const foco = diario.resumos[rota]?.foco;
  const [ultima] = diario.jogos;
  return juntar(
    foco &&
      `<div><small>Foco da próxima</small><b>${tituloDoFoco(foco)}</b><p class="fraco">${conselhoDoFoco(foco, rota)}</p></div>`,
    ultima && botaoDaUltimaPartida(ultima, diario.metas[ultima.pos].mortes),
  );
}

function botaoDaUltimaPartida({ eu, venceu }, meta) {
  const placar = `${eu.k}/${eu.d}/${eu.a}`;
  return juntar(
    '<button type="button" class="ultima" data-tela="diario">',
    retrato(eu.c),
    `<span><small>Última partida</small><b>${venceu ? 'Vitória' : 'Derrota'} com ${nomeDoCampeao(eu.c)}</b></span>`,
    `<span class="num"><b>${placar}</b><small>${contagem(eu.d, 'morte', 'mortes')}, meta até ${meta}</small></span>`,
    '</button>',
  );
}

const botaoDeAbrir = (modo, texto) =>
  `<button type="button" class="btn grande" data-abrir="${modo}">${texto}</button>`;

function acoesDaEspera(situacao) {
  if (situacao === 'achada') return botaoDeAceite();
  if (!estado.base || situacao === 'encerrado') return '';
  const montar = botaoDeAbrir('manual', 'Montar comp à mão');
  if (!estado.ultimaSelecao) return montar;
  if (situacao === 'partida') return botaoDeAbrir('rever', 'Rever o plano da seleção');
  return montar + botaoDeAbrir('rever', 'Rever a última seleção');
}

function rodape(situacao, progresso, principal) {
  const { status } = estado;
  if (situacao === 'encerrado' || !status?.patch) return '';
  const partes = [`Patch ${patchCurto(status.patch)}`];
  const daRota = status.rotas[principal];
  if (daRota) partes.push(`dados de ${NOME_DA_ROTA[principal]} de ${diaEHora(daRota.em)}`);
  if (progresso && situacao !== 'baixando') {
    partes.push(`baixando ${NOME_DA_ROTA[progresso.rota]}: ${andamento(progresso)}`);
  }
  return partes.join(' · ');
}

export function desenharEspera(situacao) {
  const principal = rotaPrincipal();
  const progresso = estado.status?.progresso;
  const { ponto, rotulo } = SITUACOES[situacao];
  const { titulo, frase } = descrever(situacao, progresso, principal);
  preencher($('esperaRotulo'), `<span class="ponto ${ponto}" aria-hidden="true"></span>${rotulo}`);
  escrever($('esperaTitulo'), titulo);
  escrever($('esperaFrase'), frase);
  desenharBarra(situacao === 'baixando' ? progresso : null);

  const comRota = !!estado.preferencias && !SEM_ROTA_PRINCIPAL.includes(situacao);
  $('esperaRota').hidden = !comRota;
  if (comRota) preencher($('esperaRota'), escolhaDaRota(principal));

  const doDiario = COM_DIARIO.includes(situacao) && estado.diario ? resumoDoDiario(principal) : '';
  $('esperaDiario').hidden = !doDiario;
  preencher($('esperaDiario'), doDiario);

  preencher($('esperaAcoes'), acoesDaEspera(situacao));
  $('esperaRodape').textContent = rodape(situacao, progresso, principal);
}

// A rota da espera é só a principal: não mexe na comp nem consulta o plano, mas pede os dados dela primeiro.
export async function escolherPrincipal(rota) {
  estado.preferencias.principal = rota;
  estado.preferencias.escolhida = true;
  estado.rotaDoDiario = rota;
  desenhar();
  await chamarApi('preferencias', { principal: rota }).catch(() => {});
  await chamarApi('analise', { rota }).catch(() => {});
  consultarStatus();
}
