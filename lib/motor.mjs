// Regras de recomendacao: funcoes puras, sem rede.
import { CONTRA } from './conselhos.mjs';
import { AMEACAS } from './ameacas.mjs';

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

// O que cada inimigo tem de forte ou de fraco. Com comp.perfil (o que ele costuma comprar) vale o numero; sem ele, a ficha do campeao.
const PROTEGE = [3190, 3109, 3157, 3107];
function tracos(comp) {
  const p = c => comp.perfil?.[c.id], maior = k => (a, b) => (p(b)?.[k] ?? 0) - (p(a)?.[k] ?? 0), i = comp.i;
  return {
    armadura: i.filter(c => p(c) ? p(c).armadura >= 85 : c.resistencia >= 3).sort(maior('armadura')),
    // Suporte raramente chega a tantos itens: a vida dele nao conta.
    vida: i.filter(c => c !== comp.supInimigo && (p(c) ? p(c).vida >= 900 : c.resistencia >= 3)).sort(maior('vida')),
    mr: i.filter(c => p(c)?.mr >= 45).sort(maior('mr')),
    frageis: i.filter(c => c.resistencia <= 1 && (!p(c) || (p(c).armadura < 40 && p(c).vida < 500))),
    critico: i.filter(c => p(c)?.critico >= 0.5).sort(maior('critico')),
    ataques: i.filter(c => p(c)?.ataque >= 0.5).sort(maior('ataque')),
    iniciam: i.filter(c => eh(c, 'engage') || eh(c, 'gancho')),
    supressao: i.filter(c => AMEACAS[c.chave]?.[2].split(' ').includes('qss')),
    parados: i.filter(c => c !== comp.supInimigo && c.mobilidade <= 1 && !c.tags.includes('Marksman') && !c.tags.includes('Mage') && (c.tags.includes('Fighter') || c.tags.includes('Tank'))),
  };
}

// Cada necessidade: quando aparece, quais itens atendem, quanto pesa e o motivo que vai para a tela.
export function necessidades(comp) {
  const n = [], por = (tipo, peso, txt, serve) => n.push({ tipo, peso, txt: typeof txt === 'string' ? () => txt : txt, serve });
  const tem = e => (id, cat) => !!cat[id]?.includes(e), da = (k, e) => (id, cat) => CONTRA[k].includes(id) || !!e && tem(e)(id, cat), sup = comp.rota === 'support', t = tracos(comp);
  // Suporte tanque conta metade: e um alvo que quase nunca decide a luta.
  const forca = l => l.reduce((s, c) => s + (c === comp.supInimigo ? 0.5 : 1), 0), ate = (max, v) => Math.min(max, v), n3 = l => nomes(l.slice(0, 3)), degrau = (l, ...v) => v[Math.min(l.length, v.length) - 1];
  if (comp.curas.length) por('cortacura', comp.curas.length > 1 ? 1.6 : 1.1, `corta a cura de ${n3(comp.curas)}`, tem('cortacura'));
  if (!sup && t.supressao.length) por('supressao', 0.9, `tira a supressão de ${n3(t.supressao)}`, tem('limpaSi'));
  if (!sup && comp.limpaveis.length >= 2) por('limpaSi', 1, `tira de você o controle de ${n3(comp.limpaveis)}`, tem('limpaSi'));
  if (sup && comp.limpaveis.length >= 2) por('limpa', 1.3, `limpa o controle de ${n3(comp.limpaveis)} no seu carry`, tem('limpa'));
  if (t.armadura.length) por('penetracao', ate(1.5, 0.35 + 0.35 * forca(t.armadura)), id => `${id === 3071 ? 'reduz' : 'fura'} a armadura de ${n3(t.armadura)}`, da('armadura', 'penArmadura'));
  if (t.mr.length) por('penMagica', ate(1.5, 0.35 + 0.35 * forca(t.mr)), id => `${id === 8010 ? 'reduz' : 'fura'} a resistência mágica de ${n3(t.mr)}`, da('mr', 'penMagica'));
  if (t.vida.length) por('vida', ate(1.1, 0.3 + 0.3 * t.vida.length), `dá mais dano em quem tem muita vida: ${n3(t.vida)}`, da('vida'));
  if (comp.escudos.length) por('antiescudo', degrau(comp.escudos, 0.5, 1), `quebra os escudos de ${n3(comp.escudos)}`, da('escudo'));
  if (comp.mergulho.length) sup ? por('protege', degrau(comp.mergulho, 0.45, 0.9), `segura o mergulho de ${n3(comp.mergulho)}`, id => PROTEGE.includes(id)) : por('sobrevive', degrau(comp.mergulho, 0.45, 0.9), `ajuda a sobreviver a ${n3(comp.mergulho)}`, da('explosao'));
  if (t.critico.length) por('critico', degrau(t.critico, 0.6, 1), `reduz o dano crítico de ${n3(t.critico)}`, da('critico'));
  if (t.ataques.length) por('ataques', degrau(t.ataques, 0.5, 0.9), `deixa os ataques de ${n3(t.ataques)} mais lentos`, da('ataques'));
  if (comp.magicos.length >= 2) por('mr', degrau(comp.magicos, 0, 0.4, 0.9, 1.4), `segura o dano mágico de ${n3(comp.magicos)}`, da('magico', 'mr'));
  if (comp.fisicos.length >= 2) por('armadura', degrau(comp.fisicos, 0, 0.4, 0.9, 1.4), `segura o dano físico de ${n3(comp.fisicos)}`, da('fisico', 'armadura'));
  if (comp.controle.length >= 2) por('tenacidade', degrau(comp.controle, 0, 0.3, 0.5), `encurta o controle de ${n3(comp.controle)}`, da('controle'));
  if (t.iniciam.length) por('feitico', degrau(t.iniciam, 0.4, 0.7), `bloqueia a primeira habilidade de ${n3(t.iniciam)}`, da('feitico'));
  if (t.parados.length) por('parados', degrau(t.parados, 0.3, 0.6), `a lentidão mantém ${n3(t.parados)} longe`, da('parados'));
  if (t.frageis.length >= 3) for (const [k, oque] of [['poucaArmadura', 'armadura'], ['poucaMr', 'resistência mágica']]) por(k, 0.25, `rende bem contra quem quase não compra ${oque}: ${n3(t.frageis)}`, da(k));
  return n;
}
// Teto da soma: responder a comp ajuda, mas nao derruba o nucleo da build. Corta-cura passa do teto porque nenhum outro item faz o papel dele.
const PESO_MAX = 1.6, somaPesos = n => Math.min(PESO_MAX, n.reduce((s, x) => s + x.peso, 0)) + (n.some(x => x.tipo === 'cortacura') ? 0.6 : 0);
export const motivosDe = (id, comp, catalogo) => necessidades(comp).filter(n => n.serve(id, catalogo)).sort((a, b) => b.peso - a.peso).map(n => n.txt(id));
// Itens alem das botas. Atirador faz seis: a missao da rota de baixo da um espaco so para as botas (patch 26.1).
export const quantosItens = rota => rota === 'support' ? 4 : rota === 'adc' ? 6 : 5;

// Quanto cada item aparece do 2o item em diante. Cada altura do jogo pesa igual: assim o item de fim de jogo nao some atras dos primeiros.
function presenca(porItem, rota) {
  const m = new Map(); let alturas = 0, jogos = 0;
  for (let vez = 2; vez <= quantosItens(rota); vez++) {
    const l = porItem.filter(x => x.vez === vez), t = l.reduce((s, x) => s + x.play, 0);
    jogos += t; if (t < 100 && vez > 2) continue;
    alturas++;
    for (const x of l) { const a = m.get(x.id) ?? { id: x.id, nome: x.nome, play: 0, uso: 0, vez: 0 }; a.play += x.play; a.uso += x.play / t; a.vez += vez * x.play / t; m.set(x.id, a); }
  }
  for (const a of m.values()) { a.vez /= a.uso; a.uso /= alturas; }
  return { m, jogos };
}
// Compram bem mais contra este rival do que contra os outros: e o dado dizendo que o item responde a ele.
export function maisContraRival(gerais, doConfronto, comp) {
  const c = presenca(doConfronto ?? [], comp.rota), g = presenca(gerais, comp.rota), pct = v => Math.round(v * 100) + '%';
  return id => {
    if (!comp.rival || c.jogos < 500 || g.jogos < 500) return null;
    const a = c.m.get(id)?.uso ?? 0, b = g.m.get(id)?.uso ?? 0, erro = Math.sqrt(Math.max(b * (1 - b), 0.01) * (1 / c.jogos + 1 / g.jogos));
    return a >= 1.3 * b && a - b >= Math.max(0.03, 4 * erro) ? `mais comprado contra ${comp.rival.nome}: ${pct(a)} contra ${pct(b)} no geral` : null;
  };
}

// Primeiro item: o mais comprado. Seguintes: uso real no campeao + o que a comp inimiga pede.
// Grupos em que o jogo so deixa ter um item (regra "limitado a 1"). Fonte: mItemGroups dos dados do jogo, patch 16.24.
const SO_UM = [[3033, 3036, 6694, 3071, 3302], [3135, 3137, 8010, 3302], [3074, 3748, 6698, 6631], [3003, 3004, 3119, 2526], [3156, 3053, 6673, 2525, 3003], [3078, 3508, 3100, 6662, 2510], [3068, 6664], [3102, 3814]];
export const naoCabemJuntos = (a, b) => a !== b && SO_UM.some(g => g.includes(a) && g.includes(b));

// Item que so vale para quem ja esta ganhando nao entra em recomendacao.
const SO_GANHANDO = [3041];

// trincas: conjuntos de tres itens que jogadores fecham juntos; separam a build de dano fisico da build de magia do mesmo campeao.
export function itensDaPartida(gerais, doConfronto, comp, catalogo, trincas = []) {
  const soma = (l, f) => { const m = new Map(); for (const x of l.filter(f)) { const a = m.get(x.id) ?? { id: x.id, nome: x.nome, play: 0, win: 0 }; a.play += x.play; a.win += x.win; m.set(x.id, a); } return m; };
  const total = m => [...m.values()].reduce((s, x) => s + x.play, 0);
  const conf = doConfronto ?? [], tudo = [...conf, ...gerais], p1c = soma(conf, x => x.vez === 1), p1 = total(p1c) >= 300 ? p1c : soma(tudo, x => x.vez === 1);
  const primeiro = [...p1.values()].sort((a, b) => b.play - a.play)[0];
  if (!primeiro) return [];
  // Taxa de vitoria so se compara entre itens fechados na mesma vez: quem chega ao 3o item ja costuma estar ganhando.
  const resto = presenca(tudo, comp.rota), restoC = presenca(conf, comp.rota), vit = new Map();
  for (const vez of [2, 3]) {
    const m = soma(tudo, x => x.vez === vez), j = total(m), media = j ? [...m.values()].reduce((s, x) => s + x.win, 0) / j : 0.5;
    for (const x of m.values()) vit.set(x.id, (vit.get(x.id) ?? 0) + (encolher(x.win, x.play, media, 500) - media) / 2);
  }
  const contraRival = maisContraRival(gerais, conf, comp), jogosT = f => trincas.filter(f).reduce((s, t) => s + t.play, 0), comPrimeiro = jogosT(t => t.ids.includes(primeiro.id)) / (jogosT(() => true) || 1);
  const combina = id => {
    const n = jogosT(t => t.ids.includes(id)); if (n < 100 || !comPrimeiro) return 0;
    return Math.log(Math.min(1, Math.max(0.05, jogosT(t => t.ids.includes(id) && t.ids.includes(primeiro.id)) / n / comPrimeiro)));
  };
  const falta = necessidades(comp), atende = id => falta.filter(n => n.serve(id, catalogo)).sort((a, b) => b.peso - a.peso);
  const diz = (id, n) => [contraRival(id), ...n.map(y => y.txt(id))].filter(Boolean).slice(0, 2);
  const out = [{ ...primeiro, uso: primeiro.play / total(p1), motivos: diz(primeiro.id, atende(primeiro.id)), primeiro: true }];
  const usadas = new Set(atende(primeiro.id).map(n => n.tipo));
  const cand = [...resto.m.values()].filter(x => x.id !== primeiro.id && x.play >= 40 && !SO_GANHANDO.includes(x.id)).map(x => {
    const uso = ((restoC.m.get(x.id)?.uso ?? 0) * restoC.jogos + 300 * x.uso) / (restoC.jogos + 300);
    return { ...x, uso, base: Math.log(uso) + combina(x.id) + 5 * (vit.get(x.id) ?? 0) };
  }).filter(x => x.uso >= 0.015);
  const tira = id => { for (let i = cand.length; i--;) if (naoCabemJuntos(cand[i].id, id)) cand.splice(i, 1); };
  tira(primeiro.id);
  while (out.length < quantosItens(comp.rota) && cand.length) {
    const nota = x => x.base + somaPesos(atende(x.id).filter(n => !usadas.has(n.tipo)));
    cand.sort((a, b) => nota(b) - nota(a));
    const novas = y => atende(y.id).filter(n => !usadas.has(n.tipo));
    // Entre dois que nao cabem juntos, fica o que responde a comp; havendo cura deles, fica o corta-cura.
    const cura = y => novas(y).some(n => n.tipo === 'cortacura'), serve = cura(cand[0]) ? null : cand.some(y => naoCabemJuntos(y.id, cand[0].id) && cura(y)) ? cura : novas(cand[0]).length ? null : y => novas(y).length;
    const melhor = serve ? Math.max(0, cand.findIndex(y => naoCabemJuntos(y.id, cand[0].id) && serve(y))) : 0, [x] = cand.splice(melhor, 1), n = novas(x);
    tira(x.id);
    n.forEach(y => usadas.add(y.tipo));
    // Sem nada novo, ainda vale dizer a que ele responde; menos corta-cura, que um so basta.
    out.push({ id: x.id, nome: x.nome, uso: x.uso, play: x.play, motivos: diz(x.id, n.length ? n : atende(x.id).filter(y => y.tipo !== 'cortacura')), altura: x.vez - (n[0]?.peso >= 0.9 ? 0.5 : 0) });
  }
  return [out[0], ...out.slice(1).sort((a, b) => a.altura - b.altura)].map(({ base, win, altura, ...x }) => x);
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

// O que jogadores do campeao compram do 2o item em diante, do mais usado ao menos; mesmo alcance e piso de itensDaPartida.
// O que so aparece contra este rival tambem entra, com piso maior: a amostra e menor.
export function itensUsados(porItem, rota, doConfronto = []) {
  const c = presenca(doConfronto, rota).m, serve = x => x.play >= 40 && !SO_GANHANDO.includes(x.id);
  return [...presenca([...doConfronto, ...porItem], rota).m.values()].filter(x => serve(x) && (x.uso >= 0.015 || (c.get(x.id)?.play >= 40 && c.get(x.id).uso >= 0.03))).sort((a, b) => b.uso - a.uso);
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
