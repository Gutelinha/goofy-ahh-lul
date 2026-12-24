// A rota inteira, não só o 1 contra 1: a sua dupla contra a deles. Atirador e suporte; nas outras rotas, com o parceiro que mais pesa.
import { temEstilo } from './composicao.mjs';
import { concluir } from './conclusao.mjs';
import { encolher, lerCurva, media, pesosDaRota, somar, taxaDeVitoria } from './estatistica.mjs';
import { daRota } from './jeito.mjs';
import { momentos, nomeDaHabilidade } from './momentos.mjs';
import { ehRotaDeBaixo, PARCEIRO } from './rotas.mjs';
import { listarNomes, plural } from './texto.mjs';

const RECARGA_MINIMA = 8; // recarga menor que isso não abre janela
const FAVORITISMO = 0.015;
const DIFERENCA_DE_RITMO = 0.012;

export function estiloDaDupla(atirador, suporte) {
  const desgasta = temEstilo(suporte, 'poke');
  if (temEstilo(suporte, 'engage') || (temEstilo(suporte, 'gancho') && !desgasta)) return 'entrada';
  if (desgasta) return 'poke';
  if (temEstilo(suporte, 'protecao')) return 'protege';
  return temEstilo(atirador, 'allin') ? 'entrada' : null;
}

const COMO_JOGAM = {
  entrada: (atirador, suporte) => `Querem lutar cedo: ${suporte} prende alguém e ${atirador} acompanha.`,
  poke: (atirador, suporte) =>
    `Querem desgastar de longe: ${suporte} tira vida aos poucos e a luta só vem com vocês já fracos.`,
  protege: (atirador, suporte) =>
    `Querem trocas curtas e tempo: ${suporte} segura as entradas enquanto ${atirador} farma.`,
};

// Primeiro o estilo da sua dupla, depois o da deles.
const O_QUE_FAZER = {
  entrada: {
    entrada: ({ meuSuporte }) =>
      `Ganha quem acertar o primeiro controle: cheguem antes ao nível 2 e entrem juntos, com ${meuSuporte} na frente.`,
    poke: ({ suporte }) => `Não troquem de longe com ${suporte}: usem as moitas e entrem de uma vez.`,
    protege: ({ atirador }) => `Forcem luta cedo: quanto mais a rota dura, melhor para ${atirador}.`,
  },
  poke: {
    entrada: ({ suporte }) =>
      `Desgastem no limite do alcance, com visão na moita: um controle de ${suporte} anula a vantagem de vocês.`,
    poke: ({ suporte }) => `Ganha quem desviar mais de ${suporte} e gastar menos mana.`,
    protege: ({ atirador }) =>
      `Pressionem ${atirador} o tempo todo e batam na torre quando a dupla deles voltar à base.`,
  },
  protege: {
    entrada: ({ suporte }) => `Quando a entrada de ${suporte} falhar, batam de volta: é a abertura de vocês.`,
    poke: ({ suporte }) =>
      `Cheguem inteiros ao nível 6: ${suporte} ganha se vocês aceitarem trocar de longe.`,
    protege: ({ meuAtirador }) => `Rota calma: deixem ${meuAtirador} farmar e disputem visão e dragão.`,
  },
};

// O que o começo e o tempo de jogo dizem vale mais que o estilo: a frase que briga com eles não entra.
function contradizNumeros(nosso, deles, comeco, ritmo) {
  const mandaPressionar = nosso === 'entrada' || (nosso === 'poke' && deles === 'protege');
  if (comeco === 'eles' && mandaPressionar) return true;
  if (ritmo === 'nos' && nosso === 'entrada' && deles === 'protege') return true;
  return comeco === 'nos' && nosso === 'protege' && deles !== 'entrada';
}

const temControleParaGank = campeao => campeao.controle >= 3 || temEstilo(campeao, 'engage');
const quemLeva = (diferenca, margem) => {
  if (Math.abs(diferenca) < margem) return 'igual';
  return diferenca > 0 ? 'nos' : 'eles';
};

// Uma linha por confronto direto: você contra o rival e o parceiro contra o dele.
function compararConfrontos(rota, nos, eles, confrontos) {
  const pesos = { eu: pesosDaRota(rota).matchup, par: pesosDaRota(PARCEIRO[rota]).matchup };
  const medidos = ['eu', 'par']
    .filter(papel => nos[papel] && confrontos[papel]?.play)
    .map(papel => {
      const { win, play, base, rival, vantagem } = confrontos[papel];
      return {
        linha: {
          a: nos[papel].id,
          b: eles[papel].id,
          wr: win / play,
          jogos: play,
          rota: vantagem ?? null,
        },
        ganho: encolher(win, play, base - rival + 0.5, pesos[papel]) - 0.5,
      };
    });
  const PONTOS = { eu: 1, rival: -1 };
  return {
    linhas: medidos.map(({ linha }) => linha),
    ganho: somar(medidos, ({ ganho }) => ganho),
    vantagemNoComeco: somar(medidos, ({ linha }) => PONTOS[linha.rota] ?? 0),
  };
}

// Quanto a dupla rende junta acima do que os dois rendem separados.
function medirSinergia(rota, sinergia) {
  if (!sinergia?.play) return null;
  const esperado = sinergia.a + sinergia.b - 0.5;
  const taxa = encolher(sinergia.win, sinergia.play, esperado, pesosDaRota(rota).sinergia);
  return { wr: taxaDeVitoria(sinergia), jogos: sinergia.play, ganho: taxa - esperado };
}

const vantagemJuntos = ({ nos, eles }) => (nos?.ganho ?? 0) - (eles?.ganho ?? 0);

function crescimentoDaDupla({ eu, par }, curvas) {
  const lidas = [eu, par].map(campeao => campeao && lerCurva(curvas[campeao.id]));
  return lidas.every(Boolean) ? media(lidas.map(curva => curva.dif)) : null;
}

// Quem cresce mais com o tempo de jogo; null quando falta a curva de alguém.
const compararRitmo = (nosso, deles) =>
  nosso === null || deles === null ? null : quemLeva(nosso - deles, DIFERENCA_DE_RITMO);

const julgar = (ganhoTotal, vantagemNoComeco) => ({
  valor: 0.5 + ganhoTotal,
  lado: quemLeva(ganhoTotal, FAVORITISMO),
  comeco: quemLeva(vantagemNoComeco, 1),
});

// "X gastou tal habilidade? São cerca de N s para trocar."
function janelaDeTroca(campeao, habilidades, acao) {
  const tecla = daRota(campeao.chave)?.abertura;
  const habilidade = tecla && habilidades?.l?.find(({ k, cd }) => k === tecla && cd[0] >= RECARGA_MINIMA);
  if (!habilidade) return null;
  const segundos = String(habilidade.cd[0]).replace('.', ',');
  return `${campeao.nome} gastou ${nomeDaHabilidade(habilidades, tecla)}? São cerca de ${segundos} s para ${acao}.`;
}

function lerRotaDeBaixo({ nossa, deles, completa, comeco, ritmo, crescimentoDeles, habs }) {
  const [atirador, suporte] = deles;
  const estiloDeles = estiloDaDupla(atirador, suporte);
  const nossoEstilo = completa ? estiloDaDupla(...nossa) : null;

  const jogam = [estiloDeles && COMO_JOGAM[estiloDeles](atirador.nome, suporte.nome)];
  if (temEstilo(atirador, 'escala')) {
    jogam.push(`${atirador.nome} precisa de tempo e itens: é mais fraco no começo.`);
  } else if (temEstilo(atirador, 'allin') && estiloDeles !== 'entrada') {
    jogam.push(`${atirador.nome} briga bem de perto: não deixe chegar em você.`);
  } else if (crescimentoDeles !== null && crescimentoDeles <= -0.02) {
    jogam.push('Rendem mais em jogo curto: respeite os primeiros minutos.');
  }

  const fazer = [];
  if (estiloDeles && nossoEstilo && !contradizNumeros(nossoEstilo, estiloDeles, comeco, ritmo)) {
    const [meuAtirador, meuSuporte] = nossa;
    const nomes = {
      atirador: atirador.nome,
      suporte: suporte.nome,
      meuAtirador: meuAtirador.nome,
      meuSuporte: meuSuporte.nome,
    };
    fazer.push(O_QUE_FAZER[nossoEstilo][estiloDeles](nomes));
  }
  fazer.push(
    janelaDeTroca(suporte, habs[suporte.id], 'trocar'),
    janelaDeTroca(atirador, habs[atirador.id], 'entrar'),
  );
  return { jogam, fazer };
}

// Nas outras rotas importa quem está na rota e quem está na selva, dos dois lados.
function lerRotaComSelva({ rota, nos, eles, completa, curvas, habs }) {
  const souSelva = rota === 'jungle';
  const rival = souSelva ? eles.par : eles.eu;
  const selva = souSelva ? eles.eu : eles.par;
  const curvaDaSelva = lerCurva(curvas[selva.id]);

  const jogam = [];
  const golpe = daRota(rival.chave)?.ameaca;
  if (golpe) {
    jogam.push(`${rival.nome} costuma começar a briga com ${nomeDaHabilidade(habs[rival.id], golpe)}.`);
  } else if (temEstilo(rival, 'poke')) jogam.push(`${rival.nome} prefere desgastar de longe.`);
  if (curvaDaSelva && curvaDaSelva.dif <= -0.015) {
    const aviso = souSelva ? 'espere invasão e ganks logo no início' : 'espere gank nos primeiros minutos';
    jogam.push(`${selva.nome} decide cedo: ${aviso}.`);
  } else if (curvaDaSelva && curvaDaSelva.dif >= 0.02) {
    jogam.push(`${selva.nome} precisa de tempo: costuma farmar no começo e aparecer mais tarde.`);
  }
  if (temControleParaGank(selva)) {
    jogam.push(`${selva.nome} tem controle forte para gank: um acerto costuma virar abate.`);
  }

  const fazer = [janelaDeTroca(rival, habs[rival.id], souSelva ? 'gankar' : 'trocar ou chamar gank')];
  const comControle = completa ? [nos.eu, nos.par].filter(temControleParaGank) : [];
  if (comControle.length) {
    const verbo = plural(comControle, 'tem', 'têm');
    fazer.push(
      `${listarNomes(comControle)} ${verbo} controle para gank: combinem o momento antes de começar.`,
    );
  }
  return { jogam, fazer };
}

// nos e eles: { eu, par } com os campeões; confrontos: { eu, par } com { play, win, base, rival, vantagem, solo };
// sinergias: { nos, eles } com { play, win, a, b }; curvas e habs: por campeão; item: nome do primeiro da build.
export function compararDupla(
  rota,
  { nos, eles, confrontos, sinergias, curvas = {}, habs = {}, item = null },
) {
  if (!eles.eu || !eles.par) return null;
  const naRotaDeBaixo = ehRotaDeBaixo(rota);
  const souSuporte = rota === 'support';
  const completa = !!(nos.eu && nos.par);
  const atiradorPrimeiro = ({ eu, par }) => (souSuporte ? [par, eu] : [eu, par]);

  const { linhas, ganho, vantagemNoComeco } = compararConfrontos(rota, nos, eles, confrontos);
  if (souSuporte) linhas.reverse();
  const juntos = {
    nos: completa ? medirSinergia(rota, sinergias.nos) : null,
    eles: medirSinergia(rota, sinergias.eles),
  };

  const crescimentoDeles = crescimentoDaDupla(eles, curvas);
  const ritmo = compararRitmo(completa ? crescimentoDaDupla(nos, curvas) : null, crescimentoDeles);
  const temVeredito = completa && linhas.length === 2;
  const veredito = temVeredito ? julgar(ganho + vantagemJuntos(juntos), vantagemNoComeco) : null;
  const conclusao = temVeredito
    ? concluir(rota, {
        ...veredito,
        solo: confrontos.eu?.solo,
        ritmo,
        rival: eles.eu.nome,
        parceiro: nos.par.nome,
        parceiroDoRival: eles.par.nome,
      })
    : null;

  const nossa = atiradorPrimeiro(nos);
  const deles = atiradorPrimeiro(eles);
  const leitura = naRotaDeBaixo
    ? lerRotaDeBaixo({ nossa, deles, completa, comeco: veredito?.comeco, ritmo, crescimentoDeles, habs })
    : lerRotaComSelva({ rota, nos, eles, completa, curvas, habs });
  const jogam = leitura.jogam.filter(Boolean);
  const fazer = leitura.fazer.filter(Boolean);
  // Na rota de baixo quem começa a briga costuma ser o suporte; nas outras, o rival direto vem antes.
  const ameacas = naRotaDeBaixo ? deles.toReversed() : [eles.eu, eles.par];
  const fases = nos.eu ? momentos(rota, nos.eu, ameacas, { habs, ritmo, item }) : [];
  if (!linhas.length && !jogam.length && !fazer.length && !fases.length) return null;

  return {
    titulo: naRotaDeBaixo ? 'Rota de baixo: 2 contra 2' : 'Sua dupla contra a deles',
    nos: nossa.map(campeao => campeao?.id ?? null),
    eles: deles.map(campeao => campeao.id),
    veredito,
    conclusao,
    linhas,
    juntos,
    jogam,
    fazer,
    fases,
  };
}
