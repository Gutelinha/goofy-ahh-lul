// Regras de recomendacao: funcoes puras, sem rede.
export const POSICOES = ['top', 'jungle', 'mid', 'adc', 'support'];
// Aliado cuja combinacao mais pesa em cada rota.
export const PARCEIRO = { top: 'jungle', jungle: 'mid', mid: 'jungle', adc: 'support', support: 'adc' };

const ESTILO = {
  engage: ['Leona', 'Nautilus', 'Alistar', 'Rell', 'Rakan', 'Amumu', 'Maokai', 'Galio', 'Poppy', 'Pantheon', 'Camille', 'Shen', 'Elise'],
  gancho: ['Thresh', 'Blitzcrank', 'Pyke', 'Nautilus', 'Morgana', 'Neeko', 'Zyra', 'Swain'],
  protecao: ['Lulu', 'Janna', 'Milio', 'Nami', 'Soraka', 'Sona', 'Yuumi', 'Karma', 'Seraphine', 'Renata', 'Zilean', 'Taric', 'Braum', 'TahmKench', 'Alistar', 'Thresh', 'Poppy', 'Morgana'],
  poke: ['Karma', 'Lux', 'Xerath', 'Velkoz', 'Brand', 'Zyra', 'Hwei', 'Zoe', 'Senna', 'Ashe', 'Seraphine', 'Nami', 'Sona', 'Heimerdinger', 'Caitlyn', 'Ezreal', 'Varus', 'Ziggs', 'Jhin', 'Syndra', 'Orianna', 'Viktor', 'Anivia', 'Teemo', 'Kennen', 'Jayce', 'Gnar', 'Quinn', 'Kayle', 'Urgot', 'Cassiopeia'],
  // Rotas solo: quem decide a troca entrando em cima.
  duelo: ['Riven', 'Renekton', 'Irelia', 'Pantheon', 'Jax', 'Darius', 'Camille', 'Fiora', 'Olaf', 'Sett', 'Volibear', 'Warwick', 'Kled', 'Tryndamere', 'Ambessa', 'Zed', 'Talon', 'Fizz', 'Akali', 'Katarina', 'Diana', 'Leblanc', 'Yasuo', 'Yone', 'Sylas', 'Naafiri', 'Qiyana', 'Ekko', 'Kassadin', 'Wukong', 'MonkeyKing', 'Nocturne'],
  antitanque: ['Vayne', 'KogMaw', 'Fiora', 'Gwen', 'Camille', 'Lillia', 'Belveth', 'MasterYi', 'Cassiopeia', 'Azir', 'Trundle', 'Kayle', 'Brand'],
  escala: ['Jinx', 'KogMaw', 'Vayne', 'Twitch', 'Aphelios', 'Zeri', 'Smolder', 'Yunara'],
  allin: ['Draven', 'Samira', 'Nilah', 'Tristana', 'Kalista', 'Lucian', 'MissFortune'],
  // Controle principal e arremesso ou supressao: Mikael e Cleanse nao removem.
  arremesso: ['Malphite', 'Alistar', 'Yasuo', 'Yone', 'Blitzcrank', 'Janna', 'Gragas', 'Rell', 'Rakan', 'Ornn', 'Zac', 'KSante', 'Diana', 'Sion', 'Chogath', 'JarvanIV', 'Vi', 'LeeSin', 'XinZhao', 'MonkeyKing', 'Poppy', 'Tristana', 'Azir', 'Aatrox', 'Warwick', 'Skarner', 'Malzahar', 'Urgot'],
  escudo: ['Lulu', 'Janna', 'Karma', 'Milio', 'Seraphine', 'Shen', 'Sett', 'Mordekaiser', 'Lux', 'Ivern', 'Orianna', 'TahmKench', 'Rakan', 'Taric'],
  cura: ['Soraka', 'Sona', 'Yuumi', 'Nami', 'Milio', 'Seraphine', 'Aatrox', 'Vladimir', 'Warwick', 'Briar', 'Swain', 'DrMundo', 'Sylas', 'Fiora', 'Olaf', 'Illaoi', 'Samira'],
};
export const eh = (c, e) => !!c && ESTILO[e].includes(c.chave);

// Puxa amostra pequena para o valor esperado: 60% em 20 jogos nao vence 53% em 5 mil.
// Pesos medidos em 23/12/2026 (patch 16.24): variancia real dos desvios, descontado o acaso.
// O confronto decide mais no topo e no meio do que na selva e no baixo. A sinergia selva-meio foi medida com poucos jogos por par: peso contido.
export const K = {
  top: { matchup: 500, sinergia: 3500, runas: 1000 }, jungle: { matchup: 1600, sinergia: 1500, runas: 1000 }, mid: { matchup: 800, sinergia: 1500, runas: 1000 },
  adc: { matchup: 1700, sinergia: 3000, runas: 1000 }, support: { matchup: 1400, sinergia: 3000, runas: 800 },
};
export const pesos = rota => K[rota] ?? K.support;
export const encolher = (vit, jogos, esperado, k) => (vit + k * esperado) / (jogos + k);

function* permutar(a) {
  if (a.length < 2) { yield a; return; }
  for (let i = 0; i < a.length; i++) for (const r of permutar([...a.slice(0, i), ...a.slice(i + 1)])) yield [a[i], ...r];
}

// O cliente nao diz a rota do inimigo: escolhe a combinacao mais provavel pela frequencia de cada campeao.
export function deduzirPosicoes(ids, porPosicao, fixos = {}) {
  const livres = ids.filter(id => !Object.values(fixos).includes(id));
  const vagas = POSICOES.filter(p => !fixos[p]);
  const taxa = (id, p) => porPosicao[p]?.[id]?.role_rate ?? 0;
  let melhor = null, nota = -Infinity;
  for (const ordem of permutar(vagas)) {
    const n = livres.reduce((s, id, i) => s + Math.log((ordem[i] ? taxa(id, ordem[i]) : 0) + 0.005), 0);
    if (n > nota) { nota = n; melhor = ordem; }
  }
  const out = { ...fixos };
  livres.forEach((id, i) => { if (melhor?.[i]) out[melhor[i]] = id; });
  return out;
}

export function lerComp(aliados, inimigos, champs, rota = 'support') {
  const de = (o, sem) => Object.entries(o).filter(([p, id]) => id && p !== sem).map(([, id]) => champs[id]).filter(Boolean);
  const a = de(aliados, rota), i = de(inimigos);
  return {
    rota, a, i, rival: champs[inimigos[rota]], adc: champs[aliados.adc], supInimigo: champs[inimigos.support], adcInimigo: champs[inimigos.adc],
    semFrente: a.length >= 3 && !a.some(c => c.resistencia >= 3),
    semMagico: a.length >= 3 && !a.some(c => c.dano === 'kMagic' || c.dano === 'kMixed'),
    semFisico: a.length >= 3 && !a.some(c => c.dano === 'kPhysical' || c.dano === 'kMixed'),
    mergulho: i.filter(c => c.tags.includes('Assassin') || (c.mobilidade >= 3 && c.resistencia < 3)),
    tanques: i.filter(c => c.resistencia >= 3), controle: i.filter(c => c.controle >= 3),
    curas: i.filter(c => eh(c, 'cura')), limpaveis: i.filter(c => c.controle >= 3 && !eh(c, 'arremesso')), escudos: i.filter(c => eh(c, 'escudo')),
    magicos: i.filter(c => c.dano === 'kMagic' && c.poder >= 2), fisicos: i.filter(c => c.dano === 'kPhysical' && c.poder >= 2),
    parados: i.length >= 3 && i.filter(c => c.mobilidade >= 2).length <= 1,
  };
}

const LISTA = new Intl.ListFormat('pt-BR');
export const nomes = l => LISTA.format(l.map(c => c.nome));

export function encaixe(c, comp) {
  const r = [], por = (pp, txt) => r.push({ pp, txt }), { rota } = comp, sup = rota === 'support';
  if (comp.semFrente && c.resistencia >= 3) por(1, 'seu time está sem linha de frente');
  if (comp.semMagico && c.dano === 'kMagic' && c.poder >= 2) por(0.8, 'seu time está sem dano mágico');
  if (comp.semFisico && c.dano === 'kPhysical' && c.poder >= 2) por(0.8, 'seu time está sem dano físico');
  if (sup && eh(comp.adc, 'escala') && eh(c, 'protecao')) por(0.8, `protege ${comp.adc.nome}, que escala`);
  if (sup && eh(comp.adc, 'allin') && eh(c, 'engage')) por(0.6, `engaja junto com ${comp.adc.nome}`);
  if (sup && comp.mergulho.length >= 2 && eh(c, 'protecao')) por(0.8, `segura ${nomes(comp.mergulho)}`);
  if ((rota === 'adc' || rota === 'mid') && comp.mergulho.length >= 2 && c.mobilidade <= 1 && c.resistencia <= 1) por(-0.6, `sem fuga contra ${nomes(comp.mergulho)}`);
  if (comp.tanques.length >= 2 && eh(c, 'antitanque')) por(0.8, `derruba ${nomes(comp.tanques)}`);
  else if ((sup || rota === 'mid') && comp.tanques.length >= 2 && eh(c, 'poke') && !eh(c, 'protecao')) por(-0.5, 'poke rende pouco contra tanques');
  if ((sup || rota === 'jungle') && comp.parados && (eh(c, 'gancho') || eh(c, 'engage'))) por(0.4, 'inimigos com pouca mobilidade');
  // Metade do peso: sao regras de bom senso, sem estatistica que as confirme.
  return { pp: Math.round(Math.max(-1, Math.min(1, r.reduce((s, x) => s + x.pp, 0) / 2)) * 10) / 10, motivos: r };
}

export function recomendarPicks({ champs, posicoes, matriz, sinergia, rota = 'support' }, { aliados, inimigos, bans = [] }, perfil, op = {}) {
  const fora = new Set([...bans, ...Object.values(inimigos), ...Object.entries(aliados).filter(([p]) => p !== rota).map(([, id]) => id)]);
  const comp = lerComp(aliados, inimigos, champs, rota), sup = posicoes[rota], k = pesos(rota), par = PARCEIRO[rota], idRival = inimigos[rota], idPar = aliados[par];
  const tenho = perfil && new Set(perfil.disponiveis);
  const lista = [];
  for (const [chave, m] of Object.entries(sup)) {
    const id = Number(chave), c = champs[id];
    if (!c || fora.has(id) || (op.soMeus && tenho && !tenho.has(id))) continue;
    const base = encolher(m.win, m.play, 0.5, 1000), partes = [], pp = v => Math.round(v * 1000) / 10;
    let total = pp(base - 0.5);
    const rival = sup[idRival];
    if (idRival) {
      const d = matriz[id]?.[idRival];
      const esperado = base - (rival ? rival.win / rival.play - 0.5 : 0);
      const v = pp(encolher(d?.win ?? 0, d?.play ?? 0, esperado, k.matchup) - base);
      total += v; partes.push({ tipo: 'matchup', pp: v, jogos: d?.play ?? 0, wr: d?.play ? d.win / d.play : null });
    }
    if (idPar) {
      const d = sinergia[idPar]?.[id], a = posicoes[par]?.[idPar];
      const esperado = base + (a ? a.win / a.play - 0.5 : 0);
      const v = d ? pp(encolher(d.win, d.play, esperado, k.sinergia) - esperado) : 0;
      total += v; partes.push({ tipo: 'sinergia', com: idPar, pp: v, jogos: d?.play ?? 0, wr: d?.play ? d.win / d.play : null });
    }
    const e = encaixe(c, comp);
    if (e.motivos.length) { total += e.pp; partes.push({ tipo: 'comp', pp: e.pp, motivos: e.motivos.map(x => x.txt) }); }
    const pontos = perfil?.maestria?.[id] ?? 0;
    if (op.maestria && pontos) {
      const v = Math.round(Math.min(0.8, Math.log10(1 + pontos / 5000) / 2) * 10) / 10;
      total += v; partes.push({ tipo: 'maestria', pp: v, pontos });
    }
    lista.push({ id, nota: Math.round(total * 10) / 10, wr: m.win / m.play, jogos: m.play, partes });
  }
  return lista.sort((x, y) => y.nota - x.nota);
}

export function sugerirBans({ posicoes, matriz, rota = 'support' }, id, fora) {
  const todos = posicoes[rota], m = matriz[id], s = todos[id];
  if (!m || !s) return [];
  const base = s.win / s.play;
  return Object.entries(m).filter(([o, d]) => !fora.has(Number(o)) && d.play >= 300 && todos[o]).map(([o, d]) => {
    const wr = encolher(d.win, d.play, base - (todos[o].win / todos[o].play - 0.5), pesos(rota).matchup);
    return { id: Number(o), wr: d.win / d.play, jogos: d.play, custo: (base - wr) * todos[o].pick_rate };
  }).filter(x => x.custo > 0).sort((a, b) => b.custo - a.custo).slice(0, 3);
}

// Ban que mais protege o trio: desvantagem media dos tres contra o rival x frequencia com que ele aparece.
export function bansDoTrio({ posicoes, matriz, rota = 'support' }, trio, fora) {
  const sup = posicoes[rota], meus = trio.filter(i => sup[i]);
  if (!meus.length) return [];
  return Object.keys(sup).map(Number).filter(o => !fora.has(o) && !trio.includes(o)).map(o => {
    const contra = meus.map(i => {
      const base = sup[i].win / sup[i].play, d = matriz[i]?.[o] ?? { win: 0, play: 0 };
      return { id: i, wr: d.play ? d.win / d.play : null, jogos: d.play, perda: base - encolher(d.win, d.play, base - (sup[o].win / sup[o].play - 0.5), pesos(rota).matchup) };
    });
    return { id: o, contra, jogos: contra.reduce((s, c) => s + c.jogos, 0), custo: contra.reduce((s, c) => s + c.perda, 0) / meus.length * sup[o].pick_rate };
  }).filter(x => x.custo > 0 && x.jogos >= 300).sort((a, b) => b.custo - a.custo).slice(0, 3);
}

const idPagina = r => [r.primary_page_id, r.secondary_page_id, ...r.primary_rune_ids, ...[...r.secondary_rune_ids].sort(), ...r.stat_mod_ids].join('-');

// Junta as paginas usadas contra os rivais mais comuns (geral) com as usadas contra o rival de agora.
export function recomendarRunas(gerais, doConfronto, wrCampeao, rota = 'support') {
  const k0 = pesos(rota).runas;
  const g = new Map(), tot = gerais.reduce((s, r) => s + r.play, 0);
  for (const r of gerais) {
    const k = idPagina(r), x = g.get(k) ?? { r, play: 0, win: 0 };
    x.play += r.play; x.win += r.win; g.set(k, x);
  }
  const c = new Map((doConfronto ?? []).map(r => [idPagina(r), r]));
  const totC = [...c.values()].reduce((s, r) => s + r.play, 0);
  const l = [];
  for (const k of new Set([...g.keys(), ...c.keys()])) {
    const a = g.get(k), b = c.get(k), uso = tot ? (a?.play ?? 0) / tot : 0, usoC = totC ? (b?.play ?? 0) / totC : 0;
    if (uso < 0.03 && usoC < 0.1) continue;
    const geral = encolher(a?.win ?? 0, a?.play ?? 0, wrCampeao, k0);
    const r = a?.r ?? b, media = b ? encolher(b.win, b.play, geral, k0) : geral;
    const erro = 0.5 / Math.sqrt((a?.play ?? 0) + (b?.play ?? 0) + k0); // amostra pequena perde pontos
    l.push({ principal: r.primary_page_id, secundaria: r.secondary_page_id, perks: [...r.primary_rune_ids, ...r.secondary_rune_ids, ...r.stat_mod_ids],
      nota: media - erro, uso, usoC, geral: a ? { jogos: a.play, wr: a.win / a.play } : null, confronto: b ? { jogos: b.play, wr: b.win / b.play } : null });
  }
  l.sort((x, y) => y.nota - x.nota);
  // Tres opcoes: a melhor, a mais usada e, de preferencia, uma com outra runa-chave.
  const maisUsada = l.toSorted((x, y) => (totC >= 200 ? y.usoC - x.usoC : 0) || y.uso - x.uso)[0];
  const out = l.slice(0, 1), outra = l.find(x => out[0] && x.perks[0] !== out[0].perks[0]);
  for (const x of [maisUsada, outra, ...l]) if (x && !out.includes(x) && out.length < 3) out.push(x);
  return out;
}

// Soma listas iguais de varios confrontos; a linha geral do campeao entra se tiver amostra maior.
export function somar(listas, geral, n) {
  const m = new Map(), k = x => [...x.ids].sort((a, b) => a - b).join();
  for (const x of listas.flat()) m.set(k(x), { ...x, play: (m.get(k(x))?.play ?? 0) + x.play });
  for (const x of geral ?? []) if (!(m.get(k(x))?.play > x.play)) m.set(k(x), x);
  return [...m.values()].sort((a, b) => b.play - a.play).slice(0, n);
}

// Cada necessidade: quando aparece, quais itens atendem e quanto pesa.
const PROTEGE = [3190, 3109, 3157, 3107], SOBREVIVE = [3157, 3026, 3102, 3814, 6673, 3053, 3156], VIDA = [3153, 6653];
function necessidades(comp) {
  const n = [], por = (tipo, peso, txt, serve) => n.push({ tipo, peso, txt, serve });
  const tem = e => (id, cat) => !!cat[id]?.includes(e), sup = comp.rota === 'support';
  if (comp.curas.length) por('cortacura', comp.curas.length > 1 ? 1.6 : 1.1, `corta a cura de ${nomes(comp.curas)}`, tem('cortacura'));
  if (!sup && comp.limpaveis.length >= 2) por('limpaSi', 1, `tira de você o controle de ${nomes(comp.limpaveis)}`, tem('limpaSi'));
  if (sup && comp.limpaveis.length >= 2) por('limpa', 1.3, `limpa o controle de ${nomes(comp.limpaveis)} no seu carry`, tem('limpa'));
  if (comp.magicos.length >= 3) por('mr', comp.magicos.length > 3 ? 1.4 : 0.9, `dano mágico de ${nomes(comp.magicos)}`, tem('mr'));
  if (comp.fisicos.length >= 3) por('armadura', comp.fisicos.length > 3 ? 1.4 : 0.9, `dano físico de ${nomes(comp.fisicos)}`, tem('armadura'));
  if (comp.mergulho.length >= 2) sup ? por('protege', 0.9, `segura o mergulho de ${nomes(comp.mergulho)}`, id => PROTEGE.includes(id)) : por('sobrevive', 0.9, `ajuda a sobreviver a ${nomes(comp.mergulho)}`, id => SOBREVIVE.includes(id));
  if (comp.tanques.length >= 2) por('penetracao', 1.1, `fura ${nomes(comp.tanques)}`, (id, cat) => VIDA.includes(id) || tem('penetracao')(id, cat));
  if (comp.escudos.length >= 2) por('antiescudo', 1, `quebra os escudos de ${nomes(comp.escudos)}`, id => id === 6695);
  return n;
}

// Primeiro item: o mais comprado. Seguintes: uso real no campeao + o que a comp inimiga pede.
export function itensDaPartida(gerais, doConfronto, comp, catalogo) {
  const soma = (l, f) => { const m = new Map(); for (const x of l.filter(f)) { const a = m.get(x.id) ?? { id: x.id, nome: x.nome, play: 0, win: 0 }; a.play += x.play; a.win += x.win; m.set(x.id, a); } return m; };
  const total = m => [...m.values()].reduce((s, x) => s + x.play, 0);
  const conf = doConfronto ?? [], tudo = [...conf, ...gerais], p1c = soma(conf, x => x.vez === 1), p1 = total(p1c) >= 300 ? p1c : soma(tudo, x => x.vez === 1);
  const primeiro = [...p1.values()].sort((a, b) => b.play - a.play)[0];
  if (!primeiro) return [];
  // Taxa de vitoria so se compara entre itens fechados na mesma vez: quem chega ao 3o item ja costuma estar ganhando.
  const depois = x => x.vez >= 2 && x.vez <= 4, resto = soma(tudo, depois), restoC = soma(conf, depois), tot = total(resto), totC = total(restoC), vit = new Map();
  for (const vez of [2, 3]) {
    const m = soma(tudo, x => x.vez === vez), j = total(m), media = j ? [...m.values()].reduce((s, x) => s + x.win, 0) / j : 0.5;
    for (const x of m.values()) vit.set(x.id, (vit.get(x.id) ?? 0) + (encolher(x.win, x.play, media, 500) - media) / 2);
  }
  const out = [{ ...primeiro, uso: primeiro.play / total(p1), motivos: [], primeiro: true }], falta = necessidades(comp);
  const atende = id => falta.filter(n => n.serve(id, catalogo));
  const usadas = new Set(atende(primeiro.id).map(n => n.tipo));
  const cand = [...resto.values()].filter(x => x.id !== primeiro.id && x.play >= 40).map(x => {
    const geral = x.play / tot, uso = totC ? ((restoC.get(x.id)?.play ?? 0) + 300 * geral) / (totC + 300) : geral;
    return { ...x, uso, base: Math.log(uso) + 5 * (vit.get(x.id) ?? 0) };
  }).filter(x => x.uso >= 0.015);
  while (out.length < (comp.rota === 'support' ? 4 : 5) && cand.length) {
    const nota = x => x.base + atende(x.id).filter(n => !usadas.has(n.tipo)).reduce((s, n) => s + n.peso, 0);
    cand.sort((a, b) => nota(b) - nota(a));
    const x = cand.shift(), n = atende(x.id).filter(y => !usadas.has(y.tipo));
    n.forEach(y => usadas.add(y.tipo));
    out.push({ id: x.id, nome: x.nome, uso: x.uso, play: x.play, motivos: n.map(y => y.txt) });
  }
  return out.map(({ base, win, ...x }) => x);
}

export function botasDaPartida(botas, comp) {
  const tot = botas.reduce((s, b) => s + b.play, 0), acha = id => botas.find(b => b.ids[0] === id && b.play / tot >= 0.08);
  const m = acha(3111), a = acha(3047);
  if (m && (comp.controle.length >= 3 || comp.magicos.length >= 3)) return { ...m, motivo: comp.controle.length >= 3 ? `muito controle (${nomes(comp.controle)})` : `dano mágico de ${nomes(comp.magicos)}` };
  if (a && comp.fisicos.length >= 3) return { ...a, motivo: `dano físico de ${nomes(comp.fisicos)}` };
  return botas[0] ? { ...botas[0], motivo: null } : null;
}

// Quando cada bota vale a pena. Bota fora da lista aparece so com o uso.
const lista3 = l => nomes(l.slice(0, 3));
const BOTA_SE = {
  3006: () => 'der para atacar sem ser pego: é a que mais acelera seus ataques',
  3008: () => 'a rota for de trocas longas e você quiser se curar causando dano',
  3009: () => 'você precisar perseguir, desviar ou sair de lentidão',
  3020: () => 'ninguém chegar em você e o plano for causar dano',
  3047: c => c.fisicos.length ? `o dano físico de ${lista3(c.fisicos)} for o que mais tira sua vida` : 'os ataques deles forem o que mais tira sua vida',
  3111: c => c.controle.length ? `o controle de ${lista3(c.controle)} estiver pegando você` : c.magicos.length ? `o dano mágico de ${lista3(c.magicos)} pesar` : 'o controle ou o dano mágico deles pesar',
  3158: () => 'você estiver seguro e quiser habilidades e feitiços mais vezes',
};
// O mesmo em poucas palavras, para o titulo na loja do jogo.
const BOTA_CURTA = { 3006: 'para atacar mais rápido', 3008: 'para se curar causando dano', 3009: 'para perseguir ou desviar', 3020: 'para causar mais dano', 3047: 'se o dano físico pesar', 3111: 'se o controle ou a magia pesar', 3158: 'para habilidades mais vezes' };
// Ate tres botas que jogadores do campeao usam de fato (5% ou mais), a desta comp na frente.
export function opcoesDeBotas(botas, comp) {
  const boa = botasDaPartida(botas, comp), tot = botas.reduce((s, b) => s + b.play, 0);
  if (!boa) return [];
  const outras = botas.filter(b => b.ids[0] !== boa.ids[0] && b.play / tot >= 0.05).sort((x, y) => y.play - x.play);
  return [boa, ...outras].slice(0, 3).map((b, i) => ({ id: b.ids[0], nome: b.ids_names[0], uso: b.play / tot, se: BOTA_SE[b.ids[0]]?.(comp) ?? null, curto: BOTA_CURTA[b.ids[0]] ?? null, motivo: i ? null : b.motivo, recomendada: !i }));
}

// O que jogadores do campeao compram do 2o ao 4o item, do mais usado ao menos; mesmo piso de itensDaPartida.
export function itensUsados(porItem) {
  const m = new Map(), l = porItem.filter(x => x.vez >= 2 && x.vez <= 4), tot = l.reduce((s, x) => s + x.play, 0);
  for (const x of l) { const a = m.get(x.id) ?? { id: x.id, nome: x.nome, play: 0 }; a.play += x.play; m.set(x.id, a); }
  return [...m.values()].map(x => ({ ...x, uso: x.play / tot })).filter(x => x.play >= 40 && x.uso >= 0.015).sort((a, b) => b.play - a.play);
}

export const FRAGMENTOS = [[5008, 5005, 5007], [5008, 5010, 5001], [5011, 5013, 5001]];

export function perksValidos({ principal, secundaria, perks }, arvores) {
  const a = arvores.find(x => x.id === principal), b = arvores.find(x => x.id === secundaria);
  if (!a || !b || a === b || !Array.isArray(perks) || perks.length !== 9 || !perks.every(Number.isInteger)) return false;
  if (!a.slots.every((s, i) => s.runes.some(r => r.id === perks[i]))) return false;
  const linha = id => b.slots.findIndex((s, i) => i > 0 && s.runes.some(r => r.id === id));
  const [x, y] = [linha(perks[4]), linha(perks[5])];
  return x > 0 && y > 0 && x !== y && FRAGMENTOS.every((f, i) => f.includes(perks[6 + i]));
}

// Trocas pontuais pela comp inimiga. "de" e "para" ficam sempre na mesma linha da arvore.
export function ajustes(pagina, comp) {
  const t = [], p = pagina.perks, troca = (de, para, txt) => { const i = p.indexOf(de); if (i >= 0 && !p.includes(para)) t.push({ indice: i, de, para, txt }); };
  // Rota de baixo olha a dupla; solo olha so o rival; selva nao tem rota.
  const baixo = comp.rota === 'support' || comp.rota === 'adc', solo = comp.rota === 'top' || comp.rota === 'mid';
  const poke = (baixo ? [comp.supInimigo, comp.adcInimigo] : solo ? [comp.rival] : []).filter(c => eh(c, 'poke'));
  const allin = baixo ? [comp.supInimigo].filter(c => eh(c, 'engage') || eh(c, 'gancho')) : solo ? [comp.rival].filter(c => eh(c, 'duelo')) : [];
  if (poke.length && !allin.length) for (const de of [8473, 8429]) troca(de, 8444, `rota de poke (${nomes(poke)})`);
  if (allin.length && !poke.length) for (const de of [8444, 8429]) troca(de, 8473, `${nomes(allin)} entra em all-in`);
  if (comp.controle.length >= 3) {
    if (p[8] !== 5013) t.push({ indice: 8, de: p[8], para: 5013, txt: `muito controle de grupo (${nomes(comp.controle)})` });
    troca(8451, 8242, 'controle de grupo pesado no time inimigo');
  }
  return t;
}
