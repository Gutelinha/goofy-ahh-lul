// O plano do campeão para esta partida: runas, itens, feitiços, dicas e a comparação das duplas.
import { alertas as listarAlertas } from './alertas.mjs';
import { acervo, dadosDaRota } from './atualizacao.mjs';
import { botasDaPartida, opcoesDeBotas } from './botas.mjs';
import { cenarios } from './cenarios.mjs';
import { lerComp } from './composicao.mjs';
import { perfilDeItens } from './conselhos.mjs';
import { lerGeral, lerGuia, lerHabilidades } from './dados.mjs';
import { emIngles, dicas as listarDicas } from './dicas.mjs';
import { compararDupla } from './duplas.mjs';
import { erroHttp } from './erros.mjs';
import { juntarListas, taxaDeVitoria } from './estatistica.mjs';
import { feiticosDaPartida } from './feiticos.mjs';
import { itensDaPartida, itensUsados, maisContraRival } from './itens.mjs';
import { motivosDe } from './necessidades.mjs';
import { sugerirBans } from './picks.mjs';
import { PARCEIRO } from './rotas.mjs';
import { ajustes, perksValidos, recomendarRunas } from './runas.mjs';
import { limparBans, limparTime, nomesDoPatch } from './selecao.mjs';

const RIVAIS_COMUNS = 6;
const RIVAIS_SEM_CONFRONTO = 3; // campeão sem confrontos medidos: compara com os mais jogados da rota
const SEM_JOGOS = { play: 0, win: 0 };

const ouNulo = promessa => promessa.catch(() => null);
const taxaOuMeio = registro => (registro ? taxaDeVitoria(registro) : 0.5);

// O que cada inimigo costuma comprar na rota dele, contra o rival mais comum: diz quem junta armadura, vida, crítico.
async function lerComprasDosInimigos({ posicoes }, inimigos) {
  const { base } = acervo;
  const lerCompras = async ([rota, id]) => {
    const daRota = posicoes[rota];
    const [rivalComum] = Object.keys(daRota)
      .map(Number)
      .filter(outro => outro !== id && base.champs[outro])
      .sort((a, b) => daRota[b].play - daRota[a].play);
    const guia = await ouNulo(lerGuia(base, rota, id, rivalComum));
    return [id, guia && perfilDeItens(guia.porItem, base.numeros)];
  };
  const perfis = await Promise.all(Object.entries(inimigos).map(lerCompras));
  return Object.fromEntries(perfis.filter(([, perfil]) => perfil));
}

function rivaisMaisComuns({ matriz, posicoes, rota }, id, idRival) {
  const daRota = posicoes[rota];
  const serve = outro => acervo.base.champs[outro] && outro !== id && outro !== idRival;
  const enfrentados = Object.entries(matriz[id] ?? {})
    .sort(([, a], [, b]) => b.play - a.play)
    .map(([outro]) => Number(outro))
    .filter(serve);
  if (enfrentados.length) return enfrentados.slice(0, RIVAIS_COMUNS);
  return Object.keys(daRota)
    .map(Number)
    .filter(serve)
    .sort((a, b) => daRota[b].play - daRota[a].play)
    .slice(0, RIVAIS_SEM_CONFRONTO);
}

// A mesma pessoa pode jogar em várias rotas: vale a curva da rota em que está agora.
function reunirCurvas(dados, id, times) {
  const curvas = {};
  for (const [rota, idNaRota] of times.flatMap(time => Object.entries(time))) {
    const curva = acervo.rotas[rota]?.curvas?.[idNaRota];
    if (curva) curvas[idNaRota] = curva;
  }
  if (dados.curvas?.[id]) curvas[id] = dados.curvas[id];
  return curvas;
}

// Sua dupla contra a deles, com os dados das duas rotas envolvidas.
async function lerDupla(dados, id, { aliados, inimigos }, { curvas, primeiroItem }) {
  const { base } = acervo;
  const { rota } = dados;
  const rotaDoParceiro = PARCEIRO[rota];
  const nos = { eu: id, par: aliados[rotaDoParceiro] };
  const eles = { eu: inimigos[rota], par: inimigos[rotaDoParceiro] };
  if (!eles.eu || !eles.par) return null;

  const existe = idDoCampeao => !!base.champs[idDoCampeao];
  const buscarGuia = (rotaDoGuia, meu, rival) =>
    existe(meu) && meu !== rival ? ouNulo(lerGuia(base, rotaDoGuia, meu, rival)) : null;
  const buscarHabilidades = async campeao => [campeao, await ouNulo(lerHabilidades(base, campeao))];
  const [guiaMeu, guiaDoParceiro, ...habilidades] = await Promise.all([
    buscarGuia(rota, nos.eu, eles.eu),
    buscarGuia(rotaDoParceiro, nos.par, eles.par),
    ...[id, eles.eu, eles.par].map(buscarHabilidades),
  ]);

  const forca = (rotaDele, campeao) => taxaOuMeio(dados.posicoes[rotaDele]?.[campeao]);
  const confronto = (rotaDele, meu, rival, guia) => ({
    ...(acervo.rotas[rotaDele]?.matriz?.[meu]?.[rival] ?? SEM_JOGOS),
    base: forca(rotaDele, meu),
    rival: forca(rotaDele, rival),
    vantagem: guia?.vantagem ?? null,
    solo: guia?.solo ?? null,
  });
  const sinergia = ({ eu, par }) => ({
    ...(dados.sinergia[par]?.[eu] ?? SEM_JOGOS),
    a: forca(rota, eu),
    b: forca(rotaDoParceiro, par),
  });
  const campeoesDe = ({ eu, par }) => ({ eu: base.champs[eu] ?? null, par: base.champs[par] ?? null });

  return compararDupla(rota, {
    item: primeiroItem,
    nos: campeoesDe(nos),
    eles: campeoesDe(eles),
    curvas,
    habs: Object.fromEntries(habilidades.filter(([, lidas]) => lidas)),
    confrontos: {
      eu: confronto(rota, nos.eu, eles.eu, guiaMeu),
      par: confronto(rotaDoParceiro, nos.par, eles.par, guiaDoParceiro),
    },
    sinergias: { nos: sinergia(nos), eles: sinergia(eles) },
  });
}

// Recargas de quem você enfrenta na rota; na de baixo, dos dois.
async function lerRecargas(rota, idRival, inimigos) {
  const { base } = acervo;
  const outroDaRota = { support: inimigos.adc, adc: inimigos.support }[rota];
  const observados = [idRival, outroDaRota].filter(id => base.champs[id]);
  const lidas = await Promise.all(
    observados.map(async id => ({ id, l: (await ouNulo(lerHabilidades(base, id)))?.l })),
  );
  return lidas.filter(recarga => recarga.l);
}

function listarRunas({ doRival, gerais }, registro, comp) {
  const { runas: arvores } = acervo.base;
  const paginas = gerais.flatMap(guia => guia.runas);
  const comTroca = (pagina, { indice, para }) => ({ ...pagina, perks: pagina.perks.with(indice, para) });
  return recomendarRunas(paginas, doRival?.runas, taxaOuMeio(registro), comp.rota)
    .filter(pagina => perksValidos(pagina, arvores))
    .map(pagina => ({
      ...pagina,
      ajustes: ajustes(pagina, comp).filter(troca => perksValidos(comTroca(pagina, troca), arvores)),
    }));
}

// Itens que ficaram fora da build, com o que responde à comp na frente.
function listarSituacionais(usados, { partida, botas, comprasGerais, comprasContraRival, comp }) {
  const jaEscolhidos = new Set([...partida.map(item => item.id), ...botas.map(bota => bota.ids[0])]);
  const motivoDoRival = maisContraRival(comprasGerais, comprasContraRival, comp);
  return usados
    .filter(({ id }) => !jaEscolhidos.has(id))
    .map(({ id, nome }) => {
      const motivos = [motivoDoRival(id), ...motivosDe(id, comp, acervo.base.itens)].filter(Boolean);
      return { id, nome, motivos: motivos.slice(0, 2) };
    })
    .sort((a, b) => !!b.motivos.length - !!a.motivos.length)
    .slice(0, 8);
}

// Guias do OP.GG para este campeão: contra o rival de agora e contra os mais comuns da rota.
async function lerGuias(dados, id, rival) {
  const buscar = outro => ouNulo(lerGuia(acervo.base, dados.rota, id, outro));
  const [doRival, ...comuns] = await Promise.all([
    rival ? buscar(rival) : null,
    ...rivaisMaisComuns(dados, id, rival).map(buscar),
  ]);
  const gerais = comuns.filter(Boolean);
  const todos = [doRival, ...gerais].filter(Boolean);
  if (!todos.length) throw erroHttp(502, 'O OP.GG não respondeu agora. Tente de novo.');
  return { doRival, gerais, todos };
}

function escolherItens({ doRival, gerais, todos }, botas, comp) {
  const { itens: catalogo } = acervo.base;
  const comprasGerais = gerais.flatMap(guia => guia.porItem);
  const comprasContraRival = doRival?.porItem;
  const trincas = todos.flatMap(guia => guia.itens);
  const partida = itensDaPartida(comprasGerais, comprasContraRival, comp, catalogo, trincas);
  const usados = itensUsados(comprasGerais, comp.rota, comprasContraRival);
  return {
    partida,
    usados,
    situacionais: listarSituacionais(usados, { partida, botas, comprasGerais, comprasContraRival, comp }),
  };
}

// O confronto direto na rota, com a taxa que se esperaria só pela força dos dois.
function lerConfronto({ matriz, posicoes, rota }, id, rival) {
  const confronto = rival ? matriz[id]?.[rival] : null;
  if (!confronto) return null;
  const forca = campeao => taxaOuMeio(posicoes[rota][campeao]);
  return { ...confronto, esperado: forca(id) - forca(rival) + 0.5 };
}

export async function montarPlano(pedido) {
  const dados = dadosDaRota(pedido.rota);
  const { base } = acervo;
  const { rota } = dados;
  const id = Number(pedido.id);
  const eu = base.champs[id];
  if (!eu) throw erroHttp(400, 'Campeão inválido.');
  const aliados = limparTime(pedido.aliados);
  const inimigos = limparTime(pedido.inimigos);
  const rival = inimigos[rota] && inimigos[rota] !== id ? inimigos[rota] : null;

  const [perfil, geral, guias] = await Promise.all([
    lerComprasDosInimigos(dados, inimigos),
    ouNulo(lerGeral(base, rota, id)),
    lerGuias(dados, id, rival),
  ]);
  const juntar = (lista, limite, linhasGerais = []) => {
    const dosGuias = guias.todos.map(guia => guia[lista]);
    return juntarListas(dosGuias, linhasGerais, limite);
  };

  const comp = { ...lerComp(aliados, inimigos, base.champs, rota), perfil };
  const botas = juntar('botas', 6);
  const bota = botasDaPartida(botas, comp);
  const botasOpcoes = opcoesDeBotas(botas, comp);
  const { partida, usados, situacionais } = escolherItens(guias, botas, comp);

  // Textos: cada um conhece o que o anterior já disse, para não repetir nem desmentir.
  const curvas = reunirCurvas(dados, id, [aliados, inimigos]);
  const [recargas, dupla] = await Promise.all([
    lerRecargas(rota, rival, inimigos),
    lerDupla(dados, id, { aliados, inimigos }, { curvas, primeiroItem: partida[0]?.nome }),
  ]);
  const { nomeItem, nomeFeitico } = nomesDoPatch();
  const alertas = listarAlertas(comp, { eu, nomeItem, nomeFeitico });
  const dicas = listarDicas(comp, {
    eu,
    concluido: !!dupla?.conclusao,
    confronto: lerConfronto(dados, id, rival),
    guia: guias.doRival,
    selvaInimiga: base.champs[inimigos.jungle],
    partida,
    bota,
    itens: base.itens,
    componentes: base.componentes,
    curvas,
    nomeItem,
  });

  const souSuporte = rota === 'support';
  const indisponiveis = new Set([...Object.values(inimigos), ...limparBans(pedido.bans)]);
  const dica = guias.doRival?.dica ?? null;
  return {
    rota,
    id,
    rival,
    runas: listarRunas(guias, dados.posicoes[rota][id], comp),
    itens: juntar('itens', 3, geral?.itens),
    botas: juntar('botas', 2, geral?.botas),
    partida,
    bota,
    botasOpcoes,
    situacionais,
    recargas,
    dupla,
    feiticos: feiticosDaPartida(juntar('feiticos', 30), comp),
    itensSup: souSuporte ? juntar('itensSup', 2) : [],
    iniciais: souSuporte ? [] : juntar('iniciais', 2),
    ordem: geral?.ordem ?? null,
    inicio: geral?.inicio ?? null,
    dica,
    dicaEmIngles: !base.lang.startsWith('en') && emIngles(dica),
    alertas,
    dicas,
    cenarios: cenarios(comp, { usados, partida, itens: base.itens, botas: botasOpcoes, dicas, alertas }),
    bans: sugerirBans(dados, id, indisponiveis),
  };
}
