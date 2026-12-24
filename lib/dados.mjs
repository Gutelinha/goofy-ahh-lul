// Baixa e guarda os dados: Riot (Data Dragon), CommunityDragon e OP.GG.
import fs from 'node:fs/promises';
import path from 'node:path';
import { gravarJson, lerJson } from './arquivos.mjs';
import { ITEM } from './conselhos.mjs';
import { chamarFerramenta, lerCompacto, nomeNoOpgg } from './opgg.mjs';
import { PARCEIRO, POSICOES } from './rotas.mjs';

const PASTA = path.join(import.meta.dirname, '..', 'cache');
const VALIDADE_MS = 12 * 3600_000;
const DESCARTE_MS = 3 * 24 * 3600_000;
const FORMATO = 5; // muda quando o conteúdo guardado muda
const DATA_DRAGON = 'https://ddragon.leagueoflegends.com';
const COMMUNITY_DRAGON =
  'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champions/';
const SUMMONERS_RIFT = '11';
const PRECO_DE_ITEM_COMPLETO = 900;
const MELHORIAS_DE_SUPORTE = [3869, 3870, 3871, 3876, 3877];
const ATRIBUTOS = [
  'FlatArmorMod',
  'FlatSpellBlockMod',
  'FlatHPPoolMod',
  'FlatCritChanceMod',
  'PercentAttackSpeedMod',
];

const arquivoDe = nome => path.join(PASTA, `${nome}.json`);
export const ler = nome => lerJson(arquivoDe(nome));
export const gravar = (nome, valor) => gravarJson(arquivoDe(nome), valor);

async function baixarJson(url) {
  const resposta = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!resposta.ok) throw new Error(`${resposta.status} em ${url}`);
  return resposta.json();
}

// Executa a função em todos os itens, no máximo "simultaneos" de cada vez.
async function emLotes(itens, simultaneos, executar) {
  const fila = itens.values();
  const trabalhar = async () => {
    for (const item of fila) await executar(item);
  };
  await Promise.all(Array.from({ length: simultaneos }, trabalhar));
}

// ---------- Base do patch: campeões, runas, itens e feitiços

export const lerPatchAtual = async () => (await baixarJson(`${DATA_DRAGON}/api/versions.json`))[0];

// O que cada item faz, lido da descrição oficial: acompanha o patch sozinho.
export function efeitos({ tags = [], description: descricao = '' }) {
  const daMagica = tags.includes('SpellBlock');
  const daArmadura = tags.includes('Armor');
  const tiraControle = /remove all crowd control/i.test(descricao);
  const tiraControleDeAliado = /remove all crowd control[^.]*ally/i.test(descricao);
  const possiveis = {
    cortacura: /wounds/i.test(descricao),
    limpa: tiraControleDeAliado,
    limpaSi: tiraControle && !tiraControleDeAliado,
    armadura: daArmadura && !daMagica,
    mr: daMagica && !daArmadura,
    penetracao: /%<\/attention> (magic|armor) penetration/i.test(descricao),
    penArmadura: /%<\/attention> armor penetration/i.test(descricao),
    penMagica: /%<\/attention> magic penetration/i.test(descricao),
  };
  return Object.keys(possiveis).filter(efeito => possiveis[efeito]);
}

function montarCampeao(campeao, nomeTraduzido, perfil) {
  const estilo = perfil?.playstyleInfo ?? {};
  const danoProvavel = campeao.info.magic > campeao.info.attack ? 'kMagic' : 'kPhysical';
  return {
    id: Number(campeao.key),
    chave: campeao.id,
    en: campeao.name,
    nome: nomeTraduzido ?? campeao.name,
    tags: campeao.tags,
    dano: perfil?.tacticalInfo?.damageType ?? danoProvavel,
    poder: estilo.damage ?? 2,
    resistencia: estilo.durability ?? (campeao.tags.includes('Tank') ? 3 : 1),
    controle: estilo.crowdControl ?? 1,
    mobilidade: estilo.mobility ?? 1,
  };
}

function resumirItens(itens, nomes) {
  const nomeDe = id => nomes[id]?.name ?? itens[id]?.name;
  const cortaCura = id => efeitos(itens[id] ?? {}).includes('cortacura');
  const lista = Object.entries(itens);
  const doMapa = lista.filter(([, item]) => item.maps?.[SUMMONERS_RIFT]);
  const ehCompleto = ([, item]) => item.gold.total >= PRECO_DE_ITEM_COMPLETO;
  const porId = (entradas, valorDe) =>
    Object.fromEntries(entradas.map(([id, item]) => [id, valorDe(item, id)]));

  const comPecaDeCortaCura = lista.filter(([id, item]) => cortaCura(id) && item.from?.some(cortaCura));
  return {
    // Peça que já corta a cura antes de o item ficar pronto.
    componentes: porId(comPecaDeCortaCura, item => {
      const peca = item.from.find(cortaCura);
      return { id: Number(peca), nome: nomeDe(peca), preco: itens[peca].gold.total };
    }),
    // [armadura, resistência mágica, vida, crítico, velocidade de ataque]
    numeros: porId(doMapa.filter(ehCompleto), ({ stats = {} }) =>
      ATRIBUTOS.map(atributo => stats[atributo] ?? 0),
    ),
    receitas: porId(
      doMapa.filter(([, item]) => item.from?.length),
      item => item.from.map(Number),
    ),
    itensDoMapa: doMapa.map(([id]) => Number(id)),
    nomes: Object.fromEntries(Object.values(ITEM).map(id => [id, nomeDe(id)])),
    itens: porId(lista.filter(ehCompleto), efeitos),
  };
}

// Muda só com o patch. O número no nome do arquivo sobe quando o formato muda.
export async function lerBase(patch, lang) {
  const nome = `base8_${patch}_${lang}`;
  const salva = await ler(nome);
  if (salva) return salva;

  const baixar = arquivo => baixarJson(`${DATA_DRAGON}/cdn/${patch}/data/${arquivo}`);
  const [campeoes, campeoesTraduzidos, runas, feiticos, itens, itensTraduzidos] = await Promise.all([
    baixar('en_US/champion.json'),
    baixar(`${lang}/champion.json`),
    baixar(`${lang}/runesReforged.json`),
    baixar(`${lang}/summoner.json`),
    baixar('en_US/item.json'),
    baixar(`${lang}/item.json`),
  ]);
  const champs = {};
  let completa = true;
  await emLotes(Object.values(campeoes.data), 12, async campeao => {
    const perfil = await baixarJson(`${COMMUNITY_DRAGON}${campeao.key}.json`).catch(() => null);
    if (!perfil) completa = false;
    champs[campeao.key] = montarCampeao(campeao, campeoesTraduzidos.data[campeao.id]?.name, perfil);
  });
  const base = {
    patch,
    lang,
    champs,
    runas,
    ...resumirItens(itens.data, itensTraduzidos.data),
    feiticos: Object.fromEntries(
      Object.values(feiticos.data).map(feitico => [feitico.key, { chave: feitico.id, nome: feitico.name }]),
    ),
  };
  if (completa) await gravar(nome, base);
  return base;
}

// ---------- Consultas por campeão

// Os campos curtos (em, f, l, k, cd) são o formato gravado em cache/ e enviado à página.
export const estaFresca = (dados, base) =>
  !!dados && dados.f === FORMATO && dados.patch === base?.patch && Date.now() - dados.em < VALIDADE_MS;

const memoria = new Map();
async function comCache(base, nome, buscar) {
  const naMemoria = memoria.get(nome);
  if (estaFresca(naMemoria, base)) return naMemoria;
  let dados = await ler(nome);
  if (!estaFresca(dados, base)) {
    dados = { em: Date.now(), f: FORMATO, patch: base.patch, ...(await buscar()) };
    await gravar(nome, dados);
  }
  memoria.set(nome, dados);
  return dados;
}

const primeirasLinhas = (linhas, limite) =>
  (linhas ?? []).slice(0, limite).map(({ ids, ids_names, play }) => ({ ids, ids_names, play }));

// Itens, feitiços e habilidades mais comuns do campeão, com a amostra inteira.
export const lerGeral = (base, rota, id) =>
  comCache(base, `geral/${base.lang}_${rota}_${id}`, async () => {
    const listas = ['core_items', 'boots', 'summoner_spells'].map(
      lista => `data.${lista}.{ids[],ids_names[],play}`,
    );
    const resposta = await chamarFerramenta('lol_get_champion_analysis', {
      game_mode: 'ranked',
      champion: nomeNoOpgg(base.champs[id].en),
      position: rota,
      lang: base.lang,
      desired_output_fields: [...listas, 'data.skill_masteries.{ids[],play}', 'data.skills.{order[],play}'],
    });
    const { data } = lerCompacto(resposta);
    const comoLista = linha => (linha?.ids ? primeirasLinhas([linha], 1) : []);
    return {
      itens: comoLista(data.core_items),
      botas: comoLista(data.boots),
      feiticos: comoLista(data.summoner_spells),
      ordem: data.skill_masteries?.ids ?? null,
      inicio: data.skills?.order?.slice(0, 3) ?? null,
    };
  });

// O OP.GG diz pelo nome quem leva vantagem; vira "eu", "rival" ou nada.
function quemLeva(nome, eu, rival) {
  if (!nome || nome === 'EVEN') return null;
  if ([rival.en, rival.nome].includes(nome)) return 'rival';
  return [eu.en, eu.nome].includes(nome) ? 'eu' : null;
}

export const lerGuia = (base, rota, id, idRival) =>
  comCache(base, `guia/${base.lang}_${rota}_${id}_${idRival}`, async () => {
    const eu = base.champs[id];
    const rival = base.champs[idRival];
    const resposta = await chamarFerramenta('lol_get_lane_matchup_guide', {
      position: rota,
      my_champion: nomeNoOpgg(eu.en),
      opponent_champion: nomeNoOpgg(rival.en),
      lang: base.lang,
    });
    const { data } = JSON.parse(resposta);
    if (!data?.summary || data.summary.id !== id) throw new Error(`OP.GG não devolveu ${eu.en}`);
    const melhoriasDeSuporte = (data.last_items ?? []).filter(({ ids }) =>
      MELHORIAS_DE_SUPORTE.includes(ids[0]),
    );
    return {
      curva: (data.game_lengths ?? []).map(({ game_length, rate }) => [game_length, rate]),
      vantagem: quemLeva(data.lane_advantage_champion, eu, rival),
      solo: quemLeva(data.lane_solo_kill_advantage_champion, eu, rival),
      versao: data.trends?.win?.[0]?.version ?? null,
      confrontos: Object.fromEntries(
        (data.counters ?? []).map(({ champion_id, play, win }) => [champion_id, { play, win }]),
      ),
      // "runes" traz só 5 páginas; "rune_pages[].builds" traz mais.
      runas: (data.rune_pages ?? []).flatMap(pagina => pagina.builds ?? []),
      itens: primeirasLinhas(data.core_items, 15),
      botas: primeirasLinhas(data.boots, 5),
      porItem: (data.single_items ?? []).flatMap(({ depth, items }) =>
        items.map(({ ids, ids_names, play, win }) => ({
          vez: depth,
          id: ids[0],
          nome: ids_names[0],
          play,
          win,
        })),
      ),
      feiticos: primeirasLinhas(data.summoner_spells, 5),
      iniciais: primeirasLinhas(data.starter_items, 5),
      itensSup: primeirasLinhas(melhoriasDeSuporte, 5),
      dica: data.opponent_champion_tip || null,
    };
  });

// Nome e recarga das habilidades, do Data Dragon.
export const lerHabilidades = (base, id) =>
  comCache(base, `hab/${base.lang}_${id}`, async () => {
    const { patch, lang, champs } = base;
    const ficha = await baixarJson(
      `${DATA_DRAGON}/cdn/${patch}/data/${lang}/champion/${champs[id].chave}.json`,
    );
    const [{ spells }] = Object.values(ficha.data);
    const habilidades = spells.map(({ name, cooldown, image }, indice) => {
      const tecla = 'QWER'[indice];
      return { k: tecla, nome: name, cd: tecla === 'R' ? cooldown : cooldown.slice(0, 1), img: image.full };
    });
    return {
      nomes: Object.fromEntries(habilidades.map(({ k, nome }) => [k, nome])),
      l: habilidades.filter(({ cd }) => cd[0] > 1),
    };
  });

// ---------- Consultas por rota

const MINIMO_DE_CAMPEOES = 20;

// Quem joga em cada rota: uma consulta só, para as cinco.
export async function lerMeta(base) {
  const salvo = await ler('meta');
  if (salvo?.patch === base.patch && Date.now() - salvo.em < VALIDADE_MS) return salvo;

  const idPorNome = Object.fromEntries(Object.values(base.champs).map(campeao => [campeao.en, campeao.id]));
  const resposta = await chamarFerramenta('lol_list_lane_meta_champions', {
    position: 'all',
    desired_output_fields: POSICOES.map(
      rota => `data.positions.${rota}[].{champion,play,win,role_rate,pick_rate,tier}`,
    ),
  });
  const { positions } = lerCompacto(resposta).data;
  const posicoes = {};
  const semPar = []; // nomes que o OP.GG escreve de outro jeito
  for (const rota of POSICOES) {
    posicoes[rota] = {};
    for (const registro of positions[rota]) {
      const id = idPorNome[registro.champion];
      if (id) posicoes[rota][id] = registro;
      else semPar.push(registro.champion);
    }
    if (Object.keys(posicoes[rota]).length < MINIMO_DE_CAMPEOES) {
      throw new Error(`OP.GG devolveu poucos campeões em ${rota}`);
    }
  }
  const meta = { em: Date.now(), patch: base.patch, posicoes, semPar };
  await gravar('meta', meta);
  return meta;
}

export async function lerRotaSalva(rota) {
  const salva = await ler(`rota_${rota}`);
  return salva?.patch ? salva : null;
}

// O par (selva, meio) serve às duas rotas: a consulta fica guardada.
async function lerSinergias(base, id, rota, rotaDoParceiro) {
  const { l: sinergias } = await comCache(base, `sinergia/${rota}_${rotaDoParceiro}_${id}`, async () => {
    const resposta = await chamarFerramenta('lol_get_champion_synergies', {
      champion: nomeNoOpgg(base.champs[id].en),
      my_position: rota,
      synergy_position: rotaDoParceiro,
      desired_output_fields: ['data.synergies[].{synergy_champion_id,play,win}'],
    });
    return { l: lerCompacto(resposta).data?.synergies ?? [] };
  });
  return sinergias;
}

const TAREFAS_SIMULTANEAS = 8;
const FALHAS_TOLERADAS = 0.2;

// Confrontos de uma rota e a sinergia dela com o parceiro principal. aoAndar(feito, total) informa o progresso.
export async function carregarRota(base, posicoes, rota, aoAndar = () => {}) {
  const rotaDoParceiro = PARCEIRO[rota];
  const daRota = Object.keys(posicoes[rota]).map(Number);
  const parceiros = Object.keys(posicoes[rotaDoParceiro]).map(Number);
  const maisJogados = daRota.toSorted((a, b) => posicoes[rota][b].play - posicoes[rota][a].play);
  const matriz = {};
  const sinergia = {};
  const curvas = {};
  let versao = null;

  // Cada par vem das duas pontas: vale a leitura com mais jogos.
  const anotarSinergia = (idParceiro, id, { play, win }) => {
    sinergia[idParceiro] ??= {};
    if (!(sinergia[idParceiro][id]?.play > play)) sinergia[idParceiro][id] = { play, win };
  };
  const lerConfrontos = async id => {
    const rivalComum = maisJogados.find(outro => outro !== id);
    const guia = await lerGuia(base, rota, id, rivalComum);
    matriz[id] = guia.confrontos;
    curvas[id] = guia.curva;
    versao ??= guia.versao;
  };
  const lerParceirosDe = async id => {
    const sinergias = await lerSinergias(base, id, rota, rotaDoParceiro);
    for (const registro of sinergias) anotarSinergia(registro.synergy_champion_id, id, registro);
  };
  const lerAliadosDoParceiro = async idParceiro => {
    const sinergias = await lerSinergias(base, idParceiro, rotaDoParceiro, rota);
    for (const registro of sinergias) anotarSinergia(idParceiro, registro.synergy_champion_id, registro);
  };

  const tarefas = [
    ...daRota.map(id => () => lerConfrontos(id)),
    ...daRota.map(id => () => lerParceirosDe(id)),
    ...parceiros.map(id => () => lerAliadosDoParceiro(id)),
  ];
  const falhas = [];
  let feitas = 0;
  await emLotes(tarefas, TAREFAS_SIMULTANEAS, async tarefa => {
    try {
      await tarefa();
    } catch (erro) {
      falhas.push(erro.message);
    }
    aoAndar(++feitas, tarefas.length);
  });
  if (falhas.length > tarefas.length * FALHAS_TOLERADAS) {
    throw new Error(`muitas falhas no OP.GG (${falhas.length}/${tarefas.length}): ${falhas[0]}`);
  }
  const dados = {
    em: Date.now(),
    f: FORMATO,
    patch: base.patch,
    versao,
    matriz,
    sinergia,
    curvas,
    falhas: falhas.length,
  };
  await gravar(`rota_${rota}`, dados);
  return dados;
}

// Consultas antigas saem do disco; só mexe dentro de cache/.
export async function limparCache() {
  for (const subpasta of ['guia', 'geral', 'sinergia', 'hab']) {
    const pasta = path.join(PASTA, subpasta);
    for (const nome of await fs.readdir(pasta).catch(() => [])) {
      const arquivo = path.join(pasta, nome);
      const info = await fs.stat(arquivo).catch(() => null);
      const vencido = info?.isFile() && nome.endsWith('.json') && Date.now() - info.mtimeMs > DESCARTE_MS;
      if (vencido) await fs.rm(arquivo, { force: true }).catch(() => {});
    }
  }
}
