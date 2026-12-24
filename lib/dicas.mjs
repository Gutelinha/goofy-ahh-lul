// Dicas da seleção: cruzam a comp com números do OP.GG. Cada uma diz o que fazer e por causa de quem.
import { AMEACAS } from './ameacas.mjs';
import { temEstilo } from './composicao.mjs';
import { ITEM } from './conselhos.mjs';
import { encolher, lerCurva, media, pesosDaRota, taxaDeVitoria } from './estatistica.mjs';
import { ehCarry, ehRotaDeBaixo } from './rotas.mjs';
import { listarNomes, plural, porcentagem } from './texto.mjs';

const CAMPEOES_COM = {
  ganchoQuePara: ['Thresh', 'Blitzcrank', 'Nautilus', 'Pyke'], // param no primeiro alvo, inclusive tropa
  camuflagem: ['Evelynn', 'Rengar', 'Twitch', 'Pyke'],
  ultimateEmArea: [
    'Amumu',
    'Malphite',
    'Orianna',
    'MissFortune',
    'Rell',
    'Seraphine',
    'Neeko',
    'Kennen',
    'Diana',
    'MonkeyKing',
    'JarvanIV',
    'Galio',
    'Sona',
    'Fiddlesticks',
    'Leona',
    'Zyra',
    'Gragas',
    'Cassiopeia',
  ],
  forcaNaLateral: ['Fiora', 'Tryndamere', 'Jax', 'Camille', 'Yorick', 'Nasus', 'Trundle', 'Sion', 'Gwen'],
};
const campeoesCom = (campeoes, traco) =>
  campeoes.filter(campeao => CAMPEOES_COM[traco].includes(campeao.chave));

const GRUPOS = ['Rota', 'Build', 'Lutas', 'Ritmo'];
const DICAS_POR_GRUPO = 3;
const JOGOS_PARA_FALAR_DO_CONFRONTO = 200;
const FAVORITISMO = 0.015; // distância dos 50% a partir da qual o confronto deixa de ser equilibrado
const DIFERENCA_ENTRE_TIMES = 0.012;

// A dica do OP.GG costuma vir em inglês mesmo quando o resto vem traduzido.
const PALAVRAS_EM_INGLES =
  /\b(the|you|your|with|when|and|is|it|her|his|to|of|on|in|by|not|this|that|they|can|will|avoid|against|during|being|early|after|before|from|trade|level)\b/gi;
export const emIngles = texto => (texto?.match(PALAVRAS_EM_INGLES) ?? []).length >= 2;

function dicaDoConfronto({ rota, rival }, { confronto, guia, concluido }) {
  if (!rival || !(confronto?.play >= JOGOS_PARA_FALAR_DO_CONFRONTO)) return null;
  const { win, play, esperado } = confronto;
  const taxa = encolher(win, play, esperado, pesosDaRota(rota).matchup);
  const numeros = `${porcentagem(taxaDeVitoria(confronto))} em ${play.toLocaleString('pt-BR')} jogos`;
  const champ = rival.id;

  // A comparação das duplas já diz o que fazer na rota: aqui fica só o fato.
  if (concluido) {
    if (Math.abs(taxa - 0.5) < FAVORITISMO) return null;
    return { txt: `Confronto ${taxa < 0.5 ? 'difícil' : 'bom'} contra ${rival.nome} (${numeros}).`, champ };
  }

  const umContraUm = ehRotaDeBaixo(rota)
    ? ''
    : ({ rival: ` ${rival.nome} costuma ganhar o 1 contra 1.`, eu: ' Você costuma ganhar o 1 contra 1.' }[
        guia?.solo
      ] ?? '');
  if (taxa <= 0.5 - FAVORITISMO) {
    const conselho = 'Farme com segurança e troque só com vantagem.';
    return {
      txt: `Confronto difícil contra ${rival.nome} (${numeros}). ${conselho}${umContraUm}`,
      champ,
      alta: true,
    };
  }
  if (taxa >= 0.5 + FAVORITISMO) {
    return {
      txt: `Confronto bom contra ${rival.nome} (${numeros}). Procure trocas cedo.${umContraUm}`,
      champ,
    };
  }
  if (!umContraUm && !guia?.vantagem) return null;
  const comeco =
    {
      rival: ', mas o começo costuma favorecer o rival: farme com segurança no começo',
      eu: ', e a rota costuma ser sua: aproveite o começo',
    }[guia.vantagem] ?? '';
  return { txt: `Contra ${rival.nome} o jogo é equilibrado (${numeros})${comeco}.${umContraUm}`, champ };
}

function dicasDeRota(comp, dados, curvaDe) {
  const lista = [dicaDoConfronto(comp, dados)];
  const { rota, suporteInimigo } = comp;
  const [gancho] = campeoesCom([suporteInimigo].filter(Boolean), 'ganchoQuePara');
  if (ehRotaDeBaixo(rota) && gancho) {
    const txt = `Fique atrás das tropas: o gancho de ${gancho.nome} para no primeiro alvo.`;
    lista.push({ txt, champ: gancho.id, alta: true });
  } else if (ehRotaDeBaixo(rota) && temEstilo(suporteInimigo, 'engage') && !AMEACAS[suporteInimigo.chave]) {
    const txt = `${suporteInimigo.nome} inicia de longe: guarde sua fuga ou controle para responder à entrada.`;
    lista.push({ txt, champ: suporteInimigo.id });
  }

  const selva = dados.selvaInimiga;
  const curvaDaSelva = curvaDe(selva);
  if (rota !== 'jungle' && curvaDaSelva && curvaDaSelva.dif <= -0.015) {
    const taxa = porcentagem(curvaDaSelva.cedo);
    const txt = `${selva.nome} vence mais em jogo curto (${taxa} até 25 min): espere ganks cedo e deixe visão no rio.`;
    lista.push({ txt, champ: selva.id });
  }

  const camuflados = campeoesCom(comp.inimigos, 'camuflagem');
  if (camuflados.length) {
    const verbo = plural(camuflados, 'camufla', 'camuflam');
    const sentinela = dados.nomeItem(ITEM.sentinelaDeControle);
    const txt = `${listarNomes(camuflados)} se ${verbo}: leve ${sentinela}, que revela quem está camuflado.`;
    lista.push({ txt, item: ITEM.sentinelaDeControle });
  }
  return lista;
}

function dicaDeCortaCura({ curas }, { eu, partida, itens, componentes }) {
  if (!curas.length) return null;
  const alta = curas.length > 1;
  const cura = `Cura de ${listarNomes(curas)}`;
  const cortaCura = partida.find(item => itens[item.id]?.includes('cortacura'));
  if (!cortaCura) {
    const txt = `${cura}: a build comum de ${eu.nome} não tem corta-cura. Combine com o time quem compra.`;
    return { txt, item: undefined, alta };
  }
  const peca = componentes[cortaCura.id];
  const antecipe = peca ? `. Antecipe ${peca.nome} (${peca.preco} de ouro), que já corta a cura` : '';
  return { txt: `${cura}: inclua ${cortaCura.nome}${antecipe}.`, item: peca?.id ?? cortaCura.id, alta };
}

function dicasDeBuild(comp, dados) {
  const lista = [dicaDeCortaCura(comp, dados)];
  const { partida, bota } = dados;

  const motivoDePenetracao = item =>
    item.motivos.find(motivo => /^(fura|reduz) a (armadura|resist)/.test(motivo));
  const penetracao = comp.tanques.length >= 2 && partida.find(motivoDePenetracao);
  if (penetracao) {
    const txt = `${penetracao.nome} ${motivoDePenetracao(penetracao)}: não deixe para o fim.`;
    lista.push({ txt, item: penetracao.id });
  }
  if (bota?.motivo) {
    lista.push({ txt: `${bota.ids_names[0]} nesta partida: ${bota.motivo}.`, item: bota.ids[0] });
  }

  const quantosCausam = dano => comp.inimigos.filter(campeao => campeao.dano === dano).length;
  if (quantosCausam('kMagic') >= 4) {
    lista.push({ txt: 'Dano inimigo quase todo mágico: resistência mágica rende mais que armadura.' });
  }
  if (quantosCausam('kPhysical') >= 4) {
    lista.push({ txt: 'Dano inimigo quase todo físico: armadura rende mais que resistência mágica.' });
  }
  return lista;
}

function dicaDeMergulho({ rota, mergulho }) {
  const nomes = listarNomes(mergulho);
  const champ = mergulho[0].id;
  if (rota === 'support') {
    const txt = `${nomes} vão no seu carry: fique colado nele e guarde seu controle para a entrada.`;
    return { txt, champ, alta: true };
  }
  if (ehCarry(rota)) {
    const txt = `${nomes} vão em cima de você: não gaste a fuga para atacar e fique atrás da linha de frente.`;
    return { txt, champ, alta: true };
  }
  const txt = `${nomes} vão nos seus carries: volte para protegê-los em vez de perseguir.`;
  return { txt, champ, alta: false };
}

function dicasDeLuta(comp, dados) {
  const lista = [];
  // Quem já está nos pontos de alerta não se repete aqui.
  const semAlerta = campeoes => campeoes.filter(campeao => !AMEACAS[campeao.chave]);
  if (comp.mergulho.length >= 2 && semAlerta(comp.mergulho).length) lista.push(dicaDeMergulho(comp));

  const emArea = campeoesCom(comp.inimigos, 'ultimateEmArea');
  if (emArea.length >= 2) {
    const txt = `Ultimates em área de ${listarNomes(emArea)}: não lute agrupado em corredor estreito da selva.`;
    lista.push({ txt, champ: emArea[0].id });
  }
  if (comp.controle.length >= 3) {
    const limpa =
      comp.rota === 'support' && comp.limpaveis.length
        ? `, e ${dados.nomeItem(ITEM.bencaoDeMikael)} limpa ${listarNomes(comp.limpaveis)}`
        : '';
    const txt = `Muito controle de grupo (${listarNomes(comp.controle)}): Tenacidade ajuda${limpa}.`;
    lista.push({ txt, champ: comp.controle[0].id });
  }
  const naLateral = semAlerta(campeoesCom(comp.inimigos, 'forcaNaLateral'));
  if (naLateral.length) {
    const verbo = plural(naLateral, 'pressiona', 'pressionam');
    const txt = `${listarNomes(naLateral)} ${verbo} rota lateral: não siga sozinho sem saber onde estão os outros.`;
    lista.push({ txt, champ: naLateral[0].id });
  }
  return lista;
}

function dicaDaMinhaCurva({ eu, concluido }, curvaDe) {
  const curva = curvaDe(eu);
  if (!curva || Math.abs(curva.dif) < 0.02) return null;
  const cresce = curva.dif > 0;
  const numeros = `vence ${porcentagem(curva.cedo)} até 25 min e ${porcentagem(curva.tarde)} depois de 30.`;
  const conselho = cresce ? ' Não force cedo.' : ' Use a vantagem antes disso.';
  const ritmo = cresce ? 'cresce com o tempo' : 'rende mais cedo';
  return { txt: `${eu.nome} ${ritmo}: ${numeros}${concluido ? '' : conselho}`, champ: eu.id };
}

function dicasDeRitmo(comp, dados, curvaDe) {
  const { eu } = dados;
  const lista = [dicaDaMinhaCurva(dados, curvaDe)];

  const crescimentos = campeoes =>
    campeoes
      .map(curvaDe)
      .filter(Boolean)
      .map(curva => curva.dif);
  const nossos = crescimentos([...comp.aliados, eu]);
  const deles = crescimentos(comp.inimigos);
  if (nossos.length >= 4 && deles.length >= 4) {
    const diferenca = media(nossos) - media(deles);
    if (diferenca >= DIFERENCA_ENTRE_TIMES) {
      const conselho = 'jogo longo favorece vocês, então troque objetivo em vez de brigar em desvantagem.';
      lista.push({ txt: `Seu time cresce mais que o deles: ${conselho}` });
    }
    if (diferenca <= -DIFERENCA_ENTRE_TIMES) {
      const txt = 'O time deles cresce mais: busquem dragões e torres cedo para fechar antes.';
      lista.push({ txt, alta: true });
    }
  }

  if (comp.semFrente && eu.resistencia < 3) {
    lista.push({ txt: 'Seu time não tem linha de frente: prefira pegar alguém isolado a lutar de frente.' });
  }
  const penetracao = 'então penetração vale mais.';
  if (comp.semMagico && eu.dano === 'kPhysical') {
    lista.push({ txt: `Seu time só causa dano físico: eles vão comprar armadura, ${penetracao}` });
  }
  if (comp.semFisico && eu.dano === 'kMagic') {
    lista.push({ txt: `Seu time só causa dano mágico: eles vão comprar resistência, ${penetracao}` });
  }
  return lista;
}

// dados: { eu, confronto: { win, play, esperado }, guia, selvaInimiga, partida, bota, itens, componentes, curvas, nomeItem, concluido }.
// concluido: a comparação das duplas já diz o que fazer na rota; aqui ficam só os fatos, para um conselho não desmentir o outro.
export function dicas(comp, dados) {
  const curvaDe = campeao => campeao && lerCurva(dados.curvas?.[campeao.id]);
  const porGrupo = {
    Rota: dicasDeRota(comp, dados, curvaDe),
    Build: dicasDeBuild(comp, dados),
    Lutas: dicasDeLuta(comp, dados),
    Ritmo: dicasDeRitmo(comp, dados, curvaDe),
  };
  // No máximo três por grupo, com as importantes na frente.
  return GRUPOS.flatMap(grupo =>
    porGrupo[grupo]
      .filter(Boolean)
      .sort((a, b) => !!b.alta - !!a.alta)
      .slice(0, DICAS_POR_GRUPO)
      .map(dica => ({ g: grupo, ...dica })),
  );
}
