// A rota inteira, nao so o 1 contra 1: a sua dupla contra a deles. Atirador e suporte; nas outras rotas, com o parceiro que mais pesa.
import { eh, encolher, pesos, PARCEIRO } from './motor.mjs';
import { curva } from './dicas.mjs';
import { AMEACAS } from './ameacas.mjs';
import { daRota, daSelva } from './jeito.mjs';

export function estiloDaDupla(adc, sup) {
  if (eh(sup, 'engage') || (eh(sup, 'gancho') && !eh(sup, 'poke'))) return 'entrada';
  if (eh(sup, 'poke')) return 'poke';
  if (eh(sup, 'protecao')) return 'protege';
  return eh(adc, 'allin') ? 'entrada' : null;
}

const CURTA = 8; // recarga menor que isso nao abre janela
const JOGAM = {
  entrada: (a, s) => `Querem lutar cedo: ${s} prende alguém e ${a} acompanha.`,
  poke: (a, s) => `Querem desgastar de longe: ${s} tira vida aos poucos e a luta só vem com vocês já fracos.`,
  protege: (a, s) => `Querem trocas curtas e tempo: ${s} segura as entradas enquanto ${a} farma.`,
};
// Primeiro o estilo da sua dupla, depois o da deles. a e s: atirador e suporte deles; an e sn: os seus.
const FAZER = {
  entrada: {
    entrada: ({ sn }) => `Ganha quem acertar o primeiro controle: cheguem antes ao nível 2 e entrem juntos, com ${sn} na frente.`,
    poke: ({ s }) => `Não troquem de longe com ${s}: usem as moitas e entrem de uma vez.`,
    protege: ({ a }) => `Forcem luta cedo: quanto mais a rota dura, melhor para ${a}.`,
  },
  poke: {
    entrada: ({ s }) => `Desgastem no limite do alcance, com visão na moita: um controle de ${s} anula a vantagem de vocês.`,
    poke: ({ s }) => `Ganha quem desviar mais de ${s} e gastar menos mana.`,
    protege: ({ a }) => `Pressionem ${a} o tempo todo e batam na torre quando a dupla deles voltar à base.`,
  },
  protege: {
    entrada: ({ s }) => `Quando a entrada de ${s} falhar, batam de volta: é a abertura de vocês.`,
    poke: ({ s }) => `Cheguem inteiros ao nível 6: ${s} ganha se vocês aceitarem trocar de longe.`,
    protege: ({ an }) => `Rota calma: deixem ${an} farmar e disputem visão e dragão.`,
  },
};
// O que o começo e o tempo de jogo dizem vale mais que o estilo: a frase que briga com eles nao entra.
const briga = (y, x, comeco, ritmo) => (comeco === 'eles' && ['entrada/entrada', 'entrada/poke', 'entrada/protege', 'poke/protege'].includes(`${y}/${x}`))
  || (ritmo === 'nos' && y === 'entrada' && x === 'protege') || (comeco === 'nos' && y === 'protege' && x !== 'entrada');

// Uma conclusao so: favorito, começo, 1 contra 1 e quem cresce mais, sem um recado desmentir o outro.
export function concluir(rota, { lado, comeco, solo = null, ritmo = null, rival, par, outro }) {
  const baixo = rota === 'adc' || rota === 'support', selva = rota === 'jungle';
  const um = comeco === 'nos' ? (lado === 'eles' ? 'Eles são favoritos no geral, mas vocês começam melhor' : 'Vocês começam melhor')
    : comeco === 'eles' ? (lado === 'nos' ? 'Vocês são favoritos no geral, mas eles começam melhor' : 'Eles começam melhor') : 'O começo é equilibrado';
  const dois = baixo ? { nos: ': usem isso para controlar a onda e as moitas.', eles: ': joguem perto da torre e não aceitem luta no nível 2.', igual: ': quem errar menos no nível 2 sai na frente.' }[comeco]
    : solo === 'rival' ? (comeco === 'eles' ? ` e ${rival} costuma ganhar o 1 contra 1: não lute sozinho.` : `. No 1 contra 1, ${rival} costuma ganhar de você: lute com ${par} por perto.`)
    : solo === 'eu' ? (comeco === 'nos' ? ' e você costuma ganhar o 1 contra 1: procure a luta cedo.' : `. No 1 contra 1 você costuma ganhar: lute quando souber onde está ${outro}.`)
    : { nos: selva ? ': dispute o rio e a selva cedo.' : `: empurre a onda e chame ${par} cedo.`, eles: selva ? ': não invada nem dispute o rio sozinho.' : ': jogue perto da torre e com visão.', igual: `: combine com ${par} antes de lutar.` }[comeco];
  const tres = ritmo === 'nos' ? (comeco === 'nos' ? ' Vocês também crescem mais com o tempo.' : ` Com o tempo vocês crescem mais: ${selva ? 'começo empatado' : 'sair da rota empatado'} já é bom.`)
    : ritmo === 'eles' ? { nos: ' Aproveitem logo: com o tempo eles crescem mais.', igual: ' Com o tempo eles crescem mais: busquem a vantagem cedo.', eles: ' Eles também crescem mais: só lutem com vantagem clara.' }[comeco] : '';
  return um + dois + tres;
}

const DEPOIS = {
  baixo: { nos: 'Lutem por dragão só com visão e o time perto: o tempo joga a favor de vocês.', eles: 'Chamem luta no dragão antes que eles cresçam.', igual: 'Cheguem primeiro ao dragão, com visão e a onda empurrada.' },
  top: { nos: 'Pressione a rota sem arriscar: o tempo joga a favor de vocês.', eles: 'Force a torre e a luta no rio antes que eles cresçam.', igual: 'Empurre a onda antes de sair para ajudar no rio.' },
  mid: { nos: 'Limpe a onda e só saia com luta boa: o tempo joga a favor de vocês.', eles: 'Empurre a onda e leve a luta para outra rota antes que eles cresçam.', igual: 'Empurre a onda e chegue primeiro na luta do rio.' },
  jungle: { nos: 'Farme bem e troque objetivo em vez de lutar em desvantagem: o tempo joga a favor de vocês.', eles: 'Marque luta em cada objetivo antes que eles cresçam.', igual: 'Deixe visão no rio e chegue primeiro ao objetivo.' },
};
const cap = t => t[0].toUpperCase() + t.slice(1);
// Nome com a tecla; habilidade com duas formas fica so com a primeira. Sem o nome, so a tecla.
const nomeHab = (h, k) => { const n = h?.nomes?.[k] ?? h?.l?.find(x => x.k === k)?.nome; return n ? `${n.split(/ [/|] /)[0]} (${k})` : k; };
const comNomes = (t, h) => cap(t.replace(/\{([QWER])\}/g, (_, k) => nomeHab(h, k)));

// O seu campeao contra aquela dupla, em tres momentos. ameacas: os dois inimigos, do que mais importa na rota para o outro.
export function momentos(rota, eu, ameacas, { habs = {}, ritmo = null, item = null } = {}) {
  const selva = rota === 'jungle', baixo = rota === 'adc' || rota === 'support', j = (selva ? daSelva : daRota)(eu.chave) ?? { seis: daRota(eu.chave)?.seis }, h = habs[eu.id];
  const um = [], dois = [];
  if (j.troca) um.push(comNomes(j.troca, h) + '.');
  if (!selva) {
    const quem = ameacas.map(c => [c, daRota(c.chave)?.ameaca]).find(x => x[1]);
    if (j.guarda && quem) um.push(`Guarde ${nomeHab(h, j.guarda)} para quando ${quem[0].nome} usar ${nomeHab(habs[quem[0].id], quem[1])}.`);
    else { const p = ameacas.find(c => eh(c, 'poke')); if (p) um.push(`Contra ${p.nome}, não fique parado nem troque vida de graça.`); }
  }
  if (j.seis) dois.push(comNomes(j.seis, h) + '.');
  const u = ameacas.map(c => [c, AMEACAS[c.chave]]).filter(x => x[1] && /ultimate/.test(x[1][1])).sort((x, y) => y[1][0] - x[1][0])[0];
  if (u) dois.push(`Do outro lado, ${u[0].nome} ${u[1][1].replace('{a}', rota === 'support' ? 'no seu carry' : 'em você').replace('{o}', rota === 'support' ? 'seu carry' : 'você')}.`);
  const tres = [item ? `Feche ${item} primeiro.` : null, DEPOIS[baixo ? 'baixo' : rota][ritmo ?? 'igual']].filter(Boolean);
  return [{ quando: selva ? 'Primeiros ganks' : 'Níveis 1 a 3', txt: um.join(' ') }, { quando: 'Nível 6', txt: dois.join(' ') }, { quando: 'Depois da primeira volta', txt: tres.join(' ') }].filter(x => x.txt);
}

// habs: por campeao, { l: [{ k, nome, cd }], nomes: { Q, W, E, R } }; item: o primeiro da build.
// nos e eles: { eu, par } com os campeoes; confrontos: { eu, par } com { play, win, base, rival, vantagem }; sinergias: { nos, eles } com { play, win, a, b }.
export function compararDupla(rota, { nos, eles, confrontos, sinergias, curvas = {}, habs = {}, item = null }) {
  const baixo = rota === 'adc' || rota === 'support', par = PARCEIRO[rota];
  if (!eles.eu || !eles.par) return null;
  const de = l => rota === 'support' ? [l.par, l.eu] : [l.eu, l.par]; // atirador primeiro
  const linhas = [], comp = nos.eu && nos.par;
  let total = 0, faixa = 0, medidos = 0;
  for (const k of ['eu', 'par']) {
    const c = confrontos[k];
    if (!nos[k] || !c?.play) continue;
    const v = encolher(c.win, c.play, c.base - c.rival + 0.5, pesos(k === 'eu' ? rota : par).matchup) - 0.5;
    total += v; medidos++; faixa += c.vantagem === 'eu' ? 1 : c.vantagem === 'rival' ? -1 : 0;
    linhas.push({ a: nos[k].id, b: eles[k].id, wr: c.win / c.play, jogos: c.play, rota: c.vantagem ?? null });
  }
  if (rota === 'support') linhas.reverse();
  const junto = s => s?.play ? { wr: s.win / s.play, jogos: s.play, ganho: encolher(s.win, s.play, s.a + s.b - 0.5, pesos(rota).sinergia) - (s.a + s.b - 0.5) } : null;
  const sn = comp ? junto(sinergias.nos) : null, se = junto(sinergias.eles);
  total += (sn?.ganho ?? 0) - (se?.ganho ?? 0);

  const veredito = !comp || medidos < 2 ? null : { valor: 0.5 + total, lado: total >= 0.015 ? 'nos' : total <= -0.015 ? 'eles' : 'igual', comeco: faixa > 0 ? 'nos' : faixa < 0 ? 'eles' : 'igual' };
  const [ae, se2] = de(eles), [an, sn2] = de(nos), jogam = [], fazer = [];
  const media2 = l => { const v = l.map(c => c && curva(curvas[c.id])); return v.every(Boolean) ? (v[0].dif + v[1].dif) / 2 : null; }, rn = comp ? media2([nos.eu, nos.par]) : null, re = media2([eles.eu, eles.par]);
  const ritmo = rn === null || re === null ? null : Math.abs(rn - re) < 0.012 ? 'igual' : rn > re ? 'nos' : 'eles';
  const conclusao = veredito && concluir(rota, { ...veredito, solo: confrontos.eu?.solo, ritmo, rival: eles.eu.nome, par: nos.par.nome, outro: eles.par.nome });
  const abriu = (c, para) => {
    const k = daRota(c.chave)?.abertura, h = k && habs[c.id]?.l?.find(x => x.k === k && x.cd[0] >= CURTA);
    if (h) fazer.push(`${c.nome} gastou ${nomeHab(habs[c.id], k)}? São cerca de ${String(h.cd[0]).replace('.', ',')} s para ${para}.`);
  };
  if (baixo) {
    const x = estiloDaDupla(ae, se2), y = comp && estiloDaDupla(an, sn2);
    if (x) jogam.push(JOGAM[x](ae.nome, se2.nome));
    if (eh(ae, 'escala')) jogam.push(`${ae.nome} precisa de tempo e itens: é mais fraco no começo.`);
    else if (eh(ae, 'allin') && x !== 'entrada') jogam.push(`${ae.nome} briga bem de perto: não deixe chegar em você.`);
    else if (re !== null && re <= -0.02) jogam.push('Rendem mais em jogo curto: respeite os primeiros minutos.');
    if (x && y && !briga(y, x, veredito?.comeco, ritmo)) fazer.push(FAZER[y][x]({ a: ae.nome, s: se2.nome, an: an.nome, sn: sn2.nome }));
    abriu(se2, 'trocar'); abriu(ae, 'entrar');
  } else {
    // Quem esta na rota e quem esta na selva, dos dois lados.
    const selva = rota === 'jungle', [re2, je] = selva ? [eles.par, eles.eu] : [eles.eu, eles.par], cj = curva(curvas[je.id]);
    const am = daRota(re2.chave)?.ameaca;
    if (am) jogam.push(`${re2.nome} costuma começar a briga com ${nomeHab(habs[re2.id], am)}.`);
    else if (eh(re2, 'poke')) jogam.push(`${re2.nome} prefere desgastar de longe.`);
    if (cj && cj.dif <= -0.015) jogam.push(`${je.nome} decide cedo: ${selva ? 'espere invasão e ganks logo no início' : 'espere gank nos primeiros minutos'}.`);
    else if (cj && cj.dif >= 0.02) jogam.push(`${je.nome} precisa de tempo: costuma farmar no começo e aparecer mais tarde.`);
    if (je.controle >= 3 || eh(je, 'engage')) jogam.push(`${je.nome} tem controle forte para gank: um acerto costuma virar abate.`);
    abriu(re2, selva ? 'gankar' : 'trocar ou chamar gank');
    const forte = comp ? [nos.eu, nos.par].filter(c => c.controle >= 3 || eh(c, 'engage')) : [];
    if (forte.length) fazer.push(`${forte.map(c => c.nome).join(' e ')} ${forte.length > 1 ? 'têm' : 'tem'} controle para gank: combinem o momento antes de começar.`);
  }
  // Na rota de baixo quem comeca a briga costuma ser o suporte; nas outras, o rival direto vem antes.
  const fases = nos.eu ? momentos(rota, nos.eu, baixo ? [se2, ae] : [eles.eu, eles.par], { habs, ritmo, item }) : [];
  if (!linhas.length && !jogam.length && !fazer.length && !fases.length) return null;
  return { titulo: baixo ? 'Rota de baixo: 2 contra 2' : 'Sua dupla contra a deles', nos: de(nos).map(c => c?.id ?? null), eles: de(eles).map(c => c.id), veredito, conclusao, linhas, juntos: { nos: sn, eles: se }, jogam, fazer, fases };
}
