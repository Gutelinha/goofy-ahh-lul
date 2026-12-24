// Baixa e guarda os dados: Riot (Data Dragon), CommunityDragon e OP.GG.
import fs from 'node:fs/promises';
import path from 'node:path';
import { ferramenta, lerCompacto, nomeOpgg } from './opgg.mjs';
import { POSICOES, PARCEIRO } from './motor.mjs';

const PASTA = path.join(import.meta.dirname, '..', 'cache');
export const VALIDADE = 12 * 3600e3;
const DD = 'https://ddragon.leagueoflegends.com';
const CD = 'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champions/';

export const ler = async n => { try { return JSON.parse(await fs.readFile(path.join(PASTA, n + '.json'), 'utf8')); } catch { return null; } };
export async function gravar(n, v) {
  const f = path.join(PASTA, n + '.json'), tmp = `${f}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  await fs.mkdir(path.dirname(f), { recursive: true });
  await fs.writeFile(tmp, JSON.stringify(v)); await fs.rename(tmp, f);
}
const json = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(`${r.status} em ${u}`); return r.json(); };
async function emLotes(itens, n, fn) {
  const fila = [...itens.entries()], out = [];
  await Promise.all(Array.from({ length: n }, async () => { for (let x; (x = fila.shift());) out[x[0]] = await fn(x[1]); }));
  return out;
}

export const patchAtual = async () => (await json(DD + '/api/versions.json'))[0];

// O que cada item faz, lido da descricao oficial: acompanha o patch sozinho.
export function efeitos({ tags = [], description: d = '' }) {
  const mr = tags.includes('SpellBlock'), ar = tags.includes('Armor'), e = [];
  if (/wounds/i.test(d)) e.push('cortacura');
  if (/remove all crowd control[^.]*ally/i.test(d)) e.push('limpa');
  else if (/remove all crowd control/i.test(d)) e.push('limpaSi');
  if (ar && !mr) e.push('armadura');
  if (mr && !ar) e.push('mr');
  if (/%<\/attention> (magic|armor) penetration/i.test(d)) e.push('penetracao');
  if (/%<\/attention> armor penetration/i.test(d)) e.push('penArmadura');
  if (/%<\/attention> magic penetration/i.test(d)) e.push('penMagica');
  return e;
}

// Campeoes, runas e feiticos: muda so com o patch.
export async function base(patch, lang) {
  const nome = `base8_${patch}_${lang}`, salvo = await ler(nome);
  if (salvo) return salvo;
  const u = `${DD}/cdn/${patch}/data/`;
  const [en, loc, runas, feiticos, itens, itensLoc] = await Promise.all([json(u + 'en_US/champion.json'), json(`${u}${lang}/champion.json`), json(`${u}${lang}/runesReforged.json`), json(`${u}${lang}/summoner.json`), json(u + 'en_US/item.json'), json(`${u}${lang}/item.json`)]);
  const champs = {}; let faltou = false;
  await emLotes(Object.values(en.data), 12, async c => {
    let p; try { p = await json(CD + c.key + '.json'); } catch { faltou = true; }
    const s = p?.playstyleInfo ?? {};
    champs[c.key] = { id: Number(c.key), chave: c.id, en: c.name, nome: loc.data[c.id]?.name ?? c.name, tags: c.tags,
      dano: p?.tacticalInfo?.damageType ?? (c.info.magic > c.info.attack ? 'kMagic' : 'kPhysical'),
      poder: s.damage ?? 2, resistencia: s.durability ?? (c.tags.includes('Tank') ? 3 : 1), controle: s.crowdControl ?? 1, mobilidade: s.mobility ?? 1 };
  });
  const corta = i => efeitos(itens.data[i] ?? {}).includes('cortacura'), nomeItem = i => itensLoc.data[i]?.name ?? itens.data[i]?.name;
  const componentes = Object.fromEntries(Object.entries(itens.data).filter(([k]) => corta(k)).flatMap(([k, i]) => { const c = i.from?.find(corta); return c ? [[k, { id: Number(c), nome: nomeItem(c), preco: itens.data[c].gold.total }]] : []; }));
  const b = { patch, lang, champs, runas, componentes,
    // [armadura, resistencia magica, vida, critico, velocidade de ataque]
    numeros: Object.fromEntries(Object.entries(itens.data).filter(([, i]) => i.maps?.['11'] && i.gold.total >= 900).map(([k, { stats: s = {} }]) => [k, ['FlatArmorMod', 'FlatSpellBlockMod', 'FlatHPPoolMod', 'FlatCritChanceMod', 'PercentAttackSpeedMod'].map(c => s[c] ?? 0)])),
    receitas: Object.fromEntries(Object.entries(itens.data).filter(([, i]) => i.maps?.['11'] && i.from?.length).map(([k, i]) => [k, i.from.map(Number)])),
    itensDoMapa: Object.entries(itens.data).filter(([, i]) => i.maps?.['11']).map(([k]) => Number(k)), nomes: Object.fromEntries([2055, 3140, 3157, 3222].map(i => [i, nomeItem(i)])), itens: Object.fromEntries(Object.entries(itens.data).filter(([, i]) => i.gold.total >= 900).map(([k, i]) => [k, efeitos(i)])), feiticos: Object.fromEntries(Object.values(feiticos.data).map(f => [f.key, { chave: f.id, nome: f.name }])) };
  if (!faltou) await gravar(nome, b);
  return b;
}

const memoria = new Map();
export const FORMATO = 5; // muda quando o conteudo guardado muda
const linhas = (l, n) => (l ?? []).slice(0, n).map(x => ({ ids: x.ids, ids_names: x.ids_names, play: x.play }));
async function comCache(b, k, buscar) {
  const vale = g => g && g.f === FORMATO && g.patch === b.patch && Date.now() - g.em < VALIDADE;
  if (vale(memoria.get(k))) return memoria.get(k);
  let g = await ler(k);
  if (!vale(g)) { g = { em: Date.now(), f: FORMATO, patch: b.patch, ...await buscar() }; await gravar(k, g); }
  memoria.set(k, g);
  return g;
}

// Itens, feiticos e habilidades mais comuns do campeao, com a amostra inteira.
export const geral = (b, rota, id) => comCache(b, `geral/${b.lang}_${rota}_${id}`, async () => {
  const campos = ['core_items', 'boots', 'summoner_spells'].map(x => `data.${x}.{ids[],ids_names[],play}`);
  const d = lerCompacto(await ferramenta('lol_get_champion_analysis', { game_mode: 'ranked', champion: nomeOpgg(b.champs[id].en), position: rota, lang: b.lang,
    desired_output_fields: [...campos, 'data.skill_masteries.{ids[],play}', 'data.skills.{order[],play}'] })).data;
  const um = x => x?.ids ? linhas([x], 1) : [];
  return { itens: um(d.core_items), botas: um(d.boots), feiticos: um(d.summoner_spells), ordem: d.skill_masteries?.ids ?? null, inicio: d.skills?.order?.slice(0, 3) ?? null };
});

export const guia = (b, rota, id, rival) => comCache(b, `guia/${b.lang}_${rota}_${id}_${rival}`, async () => {
  const bruto = JSON.parse(await ferramenta('lol_get_lane_matchup_guide', { position: rota, my_champion: nomeOpgg(b.champs[id].en), opponent_champion: nomeOpgg(b.champs[rival].en), lang: b.lang }));
  const d = bruto.data;
  if (!d?.summary || d.summary.id !== id) throw new Error('OP.GG não devolveu ' + b.champs[id].en);
  // O OP.GG diz pelo nome quem leva vantagem; vira "eu", "rival" ou nada.
  const quem = n => !n || n === 'EVEN' ? null : [b.champs[rival].en, b.champs[rival].nome].includes(n) ? 'rival' : [b.champs[id].en, b.champs[id].nome].includes(n) ? 'eu' : null;
  return { curva: (d.game_lengths ?? []).map(x => [x.game_length, x.rate]), vantagem: quem(d.lane_advantage_champion), solo: quem(d.lane_solo_kill_advantage_champion), versao: d.trends?.win?.[0]?.version ?? null,
    confrontos: Object.fromEntries((d.counters ?? []).map(c => [c.champion_id, { play: c.play, win: c.win }])),
    // "runes" traz so 5 paginas; "rune_pages[].builds" traz mais.
    runas: (d.rune_pages ?? []).flatMap(p => p.builds ?? []), itens: linhas(d.core_items, 15), botas: linhas(d.boots, 5),
    porItem: (d.single_items ?? []).flatMap(x => x.items.map(i => ({ vez: x.depth, id: i.ids[0], nome: i.ids_names[0], play: i.play, win: i.win }))),
    feiticos: linhas(d.summoner_spells, 5), iniciais: linhas(d.starter_items, 5), itensSup: linhas((d.last_items ?? []).filter(x => [3869, 3870, 3871, 3876, 3877].includes(x.ids[0])), 5),
    dica: d.opponent_champion_tip || null };
});

// Nome e recarga das habilidades, do Data Dragon.
export const habilidades = (b, id) => comCache(b, `hab/${b.lang}_${id}`, async () => {
  const s = Object.values((await json(`${DD}/cdn/${b.patch}/data/${b.lang}/champion/${b.champs[id].chave}.json`)).data)[0].spells;
  return { nomes: Object.fromEntries(s.map((x, i) => ['QWER'[i], x.name])),
    l: s.map((x, i) => ({ k: 'QWER'[i], nome: x.name, cd: i < 3 ? x.cooldown.slice(0, 1) : x.cooldown, img: x.image.full })).filter(x => x.cd[0] > 1) };
});

const recente = (x, b) => x && x.patch === b.patch && Date.now() - x.em < VALIDADE;

// Quem joga em cada rota: uma consulta so, para as cinco.
export async function meta(b) {
  const salvo = await ler('meta');
  if (recente(salvo, b)) return salvo;
  const porNome = Object.fromEntries(Object.values(b.champs).map(c => [c.en, c.id]));
  const r = lerCompacto(await ferramenta('lol_list_lane_meta_champions', { position: 'all',
    desired_output_fields: POSICOES.map(p => `data.positions.${p}[].{champion,play,win,role_rate,pick_rate,tier}`) }));
  const posicoes = {}, semPar = [];
  for (const p of POSICOES) {
    posicoes[p] = {};
    for (const x of r.data.positions[p]) { const id = porNome[x.champion]; id ? posicoes[p][id] = x : semPar.push(x.champion); }
    if (Object.keys(posicoes[p]).length < 20) throw new Error('OP.GG devolveu poucos campeões em ' + p);
  }
  const m = { em: Date.now(), patch: b.patch, posicoes, semPar };
  await gravar('meta', m);
  return m;
}

// Confrontos de uma rota e a sinergia dela com o parceiro principal.
export const rotaSalva = async (b, p) => { const x = await ler('rota_' + p); return { dados: x?.patch ? x : null, recente: x?.f === FORMATO && recente(x, b) }; };
export async function carregarRota(b, posicoes, p, aoAndar = () => { }) {
  const par = PARCEIRO[p], meus = Object.keys(posicoes[p]).map(Number), deles = Object.keys(posicoes[par]).map(Number);
  const matriz = {}, sinergia = {}, curvas = {}, falhas = []; let feito = 0, versao = null;
  const por = (aliado, eu, x) => { const s = (sinergia[aliado] ??= {}); if (!(s[eu]?.play > x.play)) s[eu] = { play: x.play, win: x.win }; };
  // O par (selva, meio) serve as duas rotas: a consulta fica guardada.
  const sin = (id, minha, outra) => comCache(b, `sinergia/${minha}_${outra}_${id}`, async () => ({ l: lerCompacto(await ferramenta('lol_get_champion_synergies', { champion: nomeOpgg(b.champs[id].en), my_position: minha, synergy_position: outra,
    desired_output_fields: ['data.synergies[].{synergy_champion_id,play,win}'] })).data?.synergies ?? [] })).then(x => x.l);
  const comum = meus.toSorted((x, y) => posicoes[p][y].play - posicoes[p][x].play);
  const tarefas = [
    ...meus.map(id => async () => { const g = await guia(b, p, id, comum.find(x => x !== id)); matriz[id] = g.confrontos; curvas[id] = g.curva; versao ??= g.versao; }),
    ...meus.map(id => async () => { for (const x of await sin(id, p, par)) por(x.synergy_champion_id, id, x); }),
    ...deles.map(id => async () => { for (const x of await sin(id, par, p)) por(id, x.synergy_champion_id, x); }),
  ];
  await emLotes(tarefas, 8, async t => { try { await t(); } catch (e) { falhas.push(e.message); } aoAndar(++feito, tarefas.length); });
  if (falhas.length > tarefas.length * 0.2) throw new Error(`muitas falhas no OP.GG (${falhas.length}/${tarefas.length}): ${falhas[0]}`);
  const r = { em: Date.now(), f: FORMATO, patch: b.patch, versao, matriz, sinergia, curvas, falhas: falhas.length };
  await gravar('rota_' + p, r);
  return r;
}

// Consultas antigas saem do disco; so mexe dentro de cache/.
export async function limparCache() {
  for (const sub of ['guia', 'geral', 'sinergia', 'hab']) {
    const dir = path.join(PASTA, sub);
    for (const f of await fs.readdir(dir).catch(() => [])) {
      const a = path.join(dir, f), s = await fs.stat(a).catch(() => null);
      if (s?.isFile() && f.endsWith('.json') && Date.now() - s.mtimeMs > 3 * 864e5) await fs.rm(a, { force: true }).catch(() => { });
    }
  }
}
