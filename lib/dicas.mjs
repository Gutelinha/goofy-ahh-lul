// Dicas da selecao: cruzam a comp com numeros do OP.GG. Cada uma diz o que fazer e por causa de quem.
import { eh, encolher, pesos, nomes } from './motor.mjs';
import { AMEACAS } from './ameacas.mjs';

export const LISTAS = {
  ganchoPara: ['Thresh', 'Blitzcrank', 'Nautilus', 'Pyke'], // param no primeiro alvo, inclusive tropa
  camuflagem: ['Evelynn', 'Rengar', 'Twitch', 'Pyke'],
  area: ['Amumu', 'Malphite', 'Orianna', 'MissFortune', 'Rell', 'Seraphine', 'Neeko', 'Kennen', 'Diana', 'MonkeyKing', 'JarvanIV', 'Galio', 'Sona', 'Fiddlesticks', 'Leona', 'Zyra', 'Gragas', 'Cassiopeia'],
  lateral: ['Fiora', 'Tryndamere', 'Jax', 'Camille', 'Yorick', 'Nasus', 'Trundle', 'Sion', 'Gwen'],
};
const pede = (c, r) => !!AMEACAS[c.chave]?.[2].split(' ').includes(r);
const na = (l, k) => l.filter(c => LISTAS[k].includes(c.chave));
const pl = (l, um, varios) => l.length > 1 ? varios : um;
const F = { limpar: 1, exaustao: 3, flash: 4, smite: 11, incendiar: 14, barreira: 21 };
const pct = v => (v * 100).toFixed(1).replace('.', ',') + '%', media = l => l.reduce((s, x) => s + x, 0) / l.length;

// Feiticos: o par mais usado do campeao e as trocas que a comp inimiga pede, so entre as que jogadores dele usam de fato.
export function feiticosDaPartida(pares, comp) {
  const tot = pares.reduce((s, x) => s + x.play, 0), base = pares[0];
  if (!base) return null;
  const uso = id => pares.filter(x => x.ids.includes(id)).reduce((s, x) => s + x.play, 0) / tot;
  const { rota } = comp, carry = rota === 'adc' || rota === 'mid', quer = [], por = (id, l, txt) => quer.push({ id, n: l.length, txt });
  const janela = comp.i.filter(c => pede(c, 'ex')).sort((x, y) => AMEACAS[y.chave][0] - AMEACAS[x.chave][0]).slice(0, 3), explode = comp.i.filter(c => c.tags.includes('Assassin'));
  if (rota !== 'jungle') {
    if (janela.length && (rota === 'support' || janela.length >= 2)) por(F.exaustao, janela, `guarde para ${nomes(janela)}`);
    if (carry && comp.limpaveis.length >= 2) por(F.limpar, comp.limpaveis, `tira o controle de ${nomes(comp.limpaveis)}; não tira arremesso nem supressão`);
    if (carry && explode.length) por(F.barreira, explode, `segura a explosão de ${nomes(explode)}`);
    if (rota !== 'adc' && comp.curas.length) por(F.incendiar, comp.curas, `reduz a cura de ${nomes(comp.curas)}`);
  }
  const de = base.ids.find(i => i !== F.flash && i !== F.smite) ?? null;
  return { ids: base.ids, uso: base.play / tot, notas: quer.filter(q => base.ids.includes(q.id)),
    trocas: de === null ? [] : quer.filter(q => !base.ids.includes(q.id) && uso(q.id) >= 0.04).map(q => ({ de, para: q.id, uso: uso(q.id), txt: q.txt, alta: uso(q.id) >= 0.25 || (q.n >= 3 && uso(q.id) >= 0.08) })).sort((a, b) => b.alta - a.alta || b.uso - a.uso).slice(0, 2) };
}

// Pontos de alerta: o que cada inimigo vai fazer e o que ganha valor contra ele nesta rota.
export function alertas(comp, { eu, nomeItem, nomeFeitico }) {
  const { rota } = comp, sup = rota === 'support', carry = rota === 'adc' || rota === 'mid', ap = eu.dano === 'kMagic';
  const [alvo, obj] = sup ? ['no seu carry', 'seu carry'] : carry ? ['em você', 'você'] : ['nos seus carries', 'seus carries'];
  return comp.i.filter(c => AMEACAS[c.chave]).map(c => {
    const [peso, faz, , plano] = AMEACAS[c.chave], r = [], por = (x, txt) => r.push({ ...x, txt });
    if (pede(c, 'ex')) por({ feitico: F.exaustao }, sup ? `${nomeFeitico(F.exaustao)} ganha valor` : `peça ${nomeFeitico(F.exaustao)} ao suporte`);
    if (carry && pede(c, 'lim')) por({ feitico: F.limpar }, `${nomeFeitico(F.limpar)} ganha valor`);
    if (carry && pede(c, 'bar')) por({ feitico: F.barreira }, `${nomeFeitico(F.barreira)} ganha valor`);
    if (sup && pede(c, 'mik')) por({ item: 3222 }, `${nomeItem(3222)} limpa seu carry`);
    if (!sup && pede(c, 'qss')) por({ item: 3140 }, `só ${nomeItem(3140)} tira a supressão`);
    if (ap && !sup && pede(c, 'zho')) por({ item: 3157 }, `${nomeItem(3157)} ganha valor`);
    return { champ: c.id, peso: peso + (c === comp.rival ? 0.5 : 0) + (r.length ? 0.3 : 0), nome: c.nome, faz: faz.replace('{a}', alvo).replace('{o}', obj), respostas: r.slice(0, 2), plano: plano ?? null };
  }).sort((a, b) => b.peso - a.peso);
}

// Curva: taxa de vitoria por duracao da partida. Ate 25 min contra 30 a 40 min.
export function curva(c) {
  const v = min => c?.find(x => x[0] === min)?.[1], cedo = v(0), tarde = [v(30), v(35)];
  return cedo && tarde.every(Boolean) ? { cedo, tarde: media(tarde), dif: media(tarde) - cedo } : null;
}

// d: eu, confronto {win, play, esperado}, guia do confronto, partida (itens), bota, itens e componentes do patch, curvas por id e nome de item.
export function dicas(comp, d) {
  const out = [], { rota, rival, eu } = { ...comp, eu: d.eu }, sup = rota === 'support', baixo = sup || rota === 'adc', carry = rota === 'adc' || rota === 'mid';
  const por = (g, txt, x = {}) => out.push({ g, txt, ...x }), cu = c => c && curva(d.curvas?.[c.id]);

  // Rota
  const m = d.confronto;
  if (rival && m?.play >= 200) {
    const v = encolher(m.win, m.play, m.esperado, pesos(rota).matchup), n = `${pct(m.win / m.play)} em ${m.play.toLocaleString('pt-BR')} jogos`, g = d.guia ?? {};
    const extra = !baixo && g.solo === 'rival' ? ` ${rival.nome} costuma ganhar o 1 contra 1.` : !baixo && g.solo === 'eu' ? ' Você costuma ganhar o 1 contra 1.' : '';
    if (v <= 0.485) por('Rota', `Confronto difícil contra ${rival.nome} (${n}). Farme com segurança e troque só com vantagem.${extra}`, { champ: rival.id, alta: true });
    else if (v >= 0.515) por('Rota', `Confronto bom contra ${rival.nome} (${n}). Procure trocas cedo.${extra}`, { champ: rival.id });
    else if (extra || g.vantagem) por('Rota', `Contra ${rival.nome} o jogo é equilibrado (${n})${g.vantagem === 'rival' ? ', mas o começo costuma favorecer o rival: farme com segurança no começo' : g.vantagem === 'eu' ? ', e a rota costuma ser sua: aproveite o começo' : ''}.${extra}`, { champ: rival.id });
  }
  const gancho = na([comp.supInimigo].filter(Boolean), 'ganchoPara')[0], engaja = comp.supInimigo;
  if (baixo && gancho) por('Rota', `Fique atrás das tropas: o gancho de ${gancho.nome} para no primeiro alvo.`, { champ: gancho.id, alta: true });
  else if (baixo && eh(engaja, 'engage') && !AMEACAS[engaja.chave]) por('Rota', `${engaja.nome} inicia de longe: guarde sua fuga ou controle para responder à entrada.`, { champ: engaja.id });
  const selva = d.selvaInimiga, cs = cu(selva);
  if (rota !== 'jungle' && cs && cs.dif <= -0.015) por('Rota', `${selva.nome} vence mais em jogo curto (${pct(cs.cedo)} até 25 min): espere ganks cedo e deixe visão no rio.`, { champ: selva.id });
  const camu = na(comp.i, 'camuflagem');
  if (camu.length) por('Rota', `${nomes(camu)} se ${pl(camu, 'camufla', 'camuflam')}: leve ${d.nomeItem(2055)}, que revela quem está camuflado.`, { item: 2055 });

  // Build
  if (comp.curas.length) {
    const i = d.partida.find(x => d.itens[x.id]?.includes('cortacura')), c = i && d.componentes[i.id];
    por('Build', i ? `Cura de ${nomes(comp.curas)}: inclua ${i.nome}${c ? `. Antecipe ${c.nome} (${c.preco} de ouro), que já corta a cura` : ''}.` : `Cura de ${nomes(comp.curas)}: a build comum de ${eu.nome} não tem corta-cura. Combine com o time quem compra.`, { item: c?.id ?? i?.id, alta: comp.curas.length > 1 });
  }
  const fura = d.partida.find(x => x.motivos.some(t => t.startsWith('fura')));
  if (fura) por('Build', `${nomes(comp.tanques)} aguentam muito dano: não deixe ${fura.nome} para o fim.`, { item: fura.id });
  if (d.bota?.motivo) por('Build', `${d.bota.ids_names[0]} nesta partida: ${d.bota.motivo}.`, { item: d.bota.ids[0] });
  if (comp.i.length >= 4) {
    const mag = comp.i.filter(c => c.dano === 'kMagic').length, fis = comp.i.filter(c => c.dano === 'kPhysical').length;
    if (mag >= 4) por('Build', 'Dano inimigo quase todo mágico: resistência mágica rende mais que armadura.');
    if (fis >= 4) por('Build', 'Dano inimigo quase todo físico: armadura rende mais que resistência mágica.');
  }

  // Lutas
  // Quem ja esta nos pontos de alerta nao se repete aqui.
  const soltos = comp.mergulho.filter(c => !AMEACAS[c.chave]);
  if (comp.mergulho.length >= 2 && soltos.length) por('Lutas', sup ? `${nomes(comp.mergulho)} vão no seu carry: fique colado nele e guarde seu controle para a entrada.`
    : carry ? `${nomes(comp.mergulho)} vão em cima de você: não gaste a fuga para atacar e fique atrás da linha de frente.`
    : `${nomes(comp.mergulho)} vão nos seus carries: volte para protegê-los em vez de perseguir.`, { champ: comp.mergulho[0].id, alta: carry || sup });
  const area = na(comp.i, 'area');
  if (area.length >= 2) por('Lutas', `Ultimates em área de ${nomes(area)}: não lute agrupado em corredor estreito da selva.`, { champ: area[0].id });
  if (comp.controle.length >= 3) por('Lutas', `Muito controle de grupo (${nomes(comp.controle)}): Tenacidade ajuda${sup && comp.limpaveis.length ? `, e ${d.nomeItem(3222)} limpa ${nomes(comp.limpaveis)}` : ''}.`, { champ: comp.controle[0].id });
  const lado = na(comp.i, 'lateral').filter(c => !AMEACAS[c.chave]);
  if (lado.length) por('Lutas', `${nomes(lado)} ${pl(lado, 'pressiona', 'pressionam')} rota lateral: não siga sozinho sem saber onde estão os outros.`, { champ: lado[0].id });

  // Ritmo de jogo
  const meu = cu(eu);
  if (meu && Math.abs(meu.dif) >= 0.02) por('Ritmo', meu.dif > 0 ? `${eu.nome} cresce com o tempo: vence ${pct(meu.cedo)} até 25 min e ${pct(meu.tarde)} depois de 30. Não force cedo.` : `${eu.nome} rende mais cedo: vence ${pct(meu.cedo)} até 25 min e ${pct(meu.tarde)} depois de 30. Use a vantagem antes disso.`, { champ: eu.id });
  const time = l => l.map(cu).filter(Boolean).map(x => x.dif), a = time([...comp.a, eu]), i = time(comp.i);
  if (a.length >= 4 && i.length >= 4) {
    const dif = media(a) - media(i);
    if (dif >= 0.012) por('Ritmo', 'Seu time cresce mais que o deles: jogo longo favorece vocês, então troque objetivo em vez de brigar em desvantagem.');
    if (dif <= -0.012) por('Ritmo', 'O time deles cresce mais: busquem dragões e torres cedo para fechar antes.', { alta: true });
  }
  if (comp.semFrente && eu.resistencia < 3) por('Ritmo', 'Seu time não tem linha de frente: prefira pegar alguém isolado a lutar de frente.');
  if (comp.semMagico && eu.dano === 'kPhysical') por('Ritmo', 'Seu time só causa dano físico: eles vão comprar armadura, então penetração vale mais.');
  if (comp.semFisico && eu.dano === 'kMagic') por('Ritmo', 'Seu time só causa dano mágico: eles vão comprar resistência, então penetração vale mais.');

  // No maximo tres por grupo, com as importantes na frente.
  return ['Rota', 'Build', 'Lutas', 'Ritmo'].flatMap(g => out.filter(x => x.g === g).sort((x, y) => !!y.alta - !!x.alta).slice(0, 3));
}
