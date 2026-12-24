// A rota inteira, nao so o 1 contra 1: a sua dupla contra a deles. Atirador e suporte; nas outras rotas, com o parceiro que mais pesa.
import { eh, encolher, pesos, PARCEIRO } from './motor.mjs';
import { curva } from './dicas.mjs';

// Habilidade que decide a troca: errou ou gastou, abre a janela.
export const CHAVE = {
  Leona: 'E', Nautilus: 'Q', Thresh: 'Q', Blitzcrank: 'Q', Pyke: 'Q', Morgana: 'Q', Lux: 'Q', Rell: 'W', Rakan: 'W', Alistar: 'W', Nami: 'Q', Lulu: 'W', Janna: 'Q', Milio: 'Q', Braum: 'Q', Xerath: 'E', Velkoz: 'E', Zyra: 'E', Swain: 'E',
  Seraphine: 'E', Soraka: 'E', Renata: 'Q', Bard: 'Q', Senna: 'W', TahmKench: 'Q', Taric: 'E', Poppy: 'E', Maokai: 'W', Neeko: 'E', Galio: 'E', Karma: 'W', Brand: 'Q', Pantheon: 'W', Elise: 'E', Hwei: 'E',
};
export const FUGA = { Ezreal: 'E', Caitlyn: 'E', Tristana: 'W', Lucian: 'E', Corki: 'W', Zeri: 'E', Smolder: 'E', Jinx: 'E', Draven: 'E', Sivir: 'E' };

// Rotas solo: a habilidade de fuga, defesa ou controle que, gasta, deixa o rival exposto.
export const JANELA = {
  Zed: 'W', Fizz: 'E', Katarina: 'E', Leblanc: 'W', Ekko: 'E', Sylas: 'E', Talon: 'E', Syndra: 'E', Lissandra: 'E', Veigar: 'E', Hwei: 'E', Azir: 'E', Viktor: 'W', Ahri: 'E', Xerath: 'E', Velkoz: 'E', Lux: 'Q', Zoe: 'E', Taliyah: 'E', Orianna: 'E', Neeko: 'E', Galio: 'E', Swain: 'E', Akali: 'W', Yone: 'E', Naafiri: 'E', Qiyana: 'E', Aurora: 'E', Annie: 'E', Vladimir: 'W', Malzahar: 'Q', Anivia: 'Q', Ziggs: 'W', Smolder: 'E', Tristana: 'W', Corki: 'W', Vex: 'E',
  Camille: 'E', Jax: 'E', Riven: 'E', Renekton: 'E', Gnar: 'E', Kennen: 'E', Jayce: 'E', Gwen: 'E', Ornn: 'E', Darius: 'E', Garen: 'Q', Sett: 'E', Tryndamere: 'E', Vayne: 'E', Teemo: 'Q', Quinn: 'E', Gangplank: 'W', Urgot: 'E', Shen: 'E', Poppy: 'E', Nasus: 'W', Mordekaiser: 'E', KSante: 'E', Yorick: 'W', Illaoi: 'E', Kled: 'E', Singed: 'E', Fiora: 'W', Chogath: 'Q', Pantheon: 'W', Rumble: 'E', Malphite: 'Q', Aatrox: 'W', Volibear: 'Q', Zac: 'E', Sion: 'Q', Maokai: 'W', Trundle: 'E', Irelia: 'E',
};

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
// Primeiro o estilo da sua dupla, depois o da deles. s = suporte deles, m = seu suporte.
const FAZER = {
  entrada: {
    entrada: s => ['Ganha quem acertar o primeiro controle. Limpem a primeira onda rápido para chegar antes ao nível 2 e entrar.', 'Se eles chegarem antes ao nível 2, recuem até igualar.'],
    poke: s => [`Não aceitem perder vida de graça: entrem logo depois que ${s} gastar a habilidade principal.`, 'Usem as moitas para encurtar a distância.'],
    protege: s => ['Forcem luta cedo: quanto mais o tempo passa, melhor para eles.', `Entrem depois que ${s} gastar a defesa, não antes.`],
  },
  poke: {
    entrada: s => [`Desgastem no limite do alcance e nunca fiquem perto de ${s}: um controle acertado anula a vantagem.`, 'Mantenham tropas entre vocês e eles, e visão nas moitas.'],
    poke: s => ['Ganha quem desviar mais e gastar menos mana. Troquem quando a habilidade principal deles estiver em recarga.', 'Não disputem tropa com metade da vida.'],
    protege: s => ['Pressionem o tempo todo: eles querem uma rota calma.', 'Forcem a volta deles à base e usem esse tempo para bater na torre.'],
  },
  protege: {
    entrada: (s, m) => [`A defesa de ${m} é para a entrada de ${s}. Não a gaste em troca pequena.`, 'Quando a entrada deles falhar, batam de volta: é a janela de vocês.'],
    poke: s => ['Fiquem atrás das tropas e aceitem perder algumas: chegar inteiro ao nível 6 vale mais.', 'Troquem só quando eles gastarem a habilidade principal.'],
    protege: s => ['Rota calma: farmem bem e disputem visão e dragão.', 'Quem errar menos tropa sai na frente, então evitem brigas longas sem motivo.'],
  },
};

// nos e eles: { eu, par } com os campeoes; confrontos: { eu, par } com { play, win, base, rival, vantagem }; sinergias: { nos, eles } com { play, win, a, b }.
export function compararDupla(rota, { nos, eles, confrontos, sinergias, curvas = {}, habs = {} }) {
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
  if (baixo) {
    const x = estiloDaDupla(ae, se2), y = comp && estiloDaDupla(an, sn2);
    if (x) jogam.push(JOGAM[x](ae.nome, se2.nome));
    if (eh(ae, 'escala')) jogam.push(`${ae.nome} precisa de tempo e itens: é mais fraco no começo.`);
    else if (eh(ae, 'allin') && x !== 'entrada') jogam.push(`${ae.nome} briga bem de perto: não deixe chegar em você.`);
    if (x && y) fazer.push(...FAZER[y][x](se2.nome, sn2.nome));
    const hab = (c, k) => k && habs[c.id]?.find(h => h.k === k && h.cd[0] >= CURTA), hs = hab(se2, CHAVE[se2.chave]), ha = hab(ae, FUGA[ae.chave]), seg = h => String(h.cd[0]).replace('.', ',');
    if (hs) fazer.push(`${se2.nome} gastou ${hs.nome} (${hs.k})? Vocês têm cerca de ${seg(hs)} s para trocar.`);
    if (ha) fazer.push(`Sem ${ha.nome} (${ha.k}, ${seg(ha)} s), ${ae.nome} fica sem a principal defesa: é a hora de entrar.`);
  }
  const ritmo = l => { const v = l.map(c => c && curva(curvas[c.id])); return v.every(Boolean) ? (v[0].dif + v[1].dif) / 2 : null; }, rn = comp ? ritmo([nos.eu, nos.par]) : null, re = ritmo([eles.eu, eles.par]);
  const segura = !baixo && veredito?.comeco === 'eles'; // nao manda sair na frente e segurar a rota ao mesmo tempo
  if (rn !== null && re !== null && Math.abs(rn - re) >= 0.012 && !(segura && rn < re)) fazer.push(rn > re ? 'A dupla de vocês cresce mais com o tempo: sair da rota empatado já é bom.' : 'A dupla deles cresce mais com o tempo: tentem sair da rota na frente.');
  else if (re !== null && re <= -0.02) jogam.push('Rendem mais em jogo curto: respeite os primeiros minutos.');
  if (!baixo) {
    // Quem esta na rota e quem esta na selva, dos dois lados.
    const selva = rota === 'jungle', [re2, je] = selva ? [eles.par, eles.eu] : [eles.eu, eles.par], cj = curva(curvas[je.id]);
    if (cj && cj.dif <= -0.015) jogam.push(`${je.nome} decide cedo: ${selva ? 'espere invasão e ganks logo no início' : 'espere gank nos primeiros minutos'}.`);
    else if (cj && cj.dif >= 0.02) jogam.push(`${je.nome} precisa de tempo: costuma farmar no começo e aparecer mais tarde.`);
    if (je.controle >= 3 || eh(je, 'engage')) jogam.push(`${je.nome} tem controle forte para gank: um acerto costuma virar abate.`);
    if (confrontos.eu?.solo === 'rival') jogam.push(`${eles.eu.nome} costuma ganhar o 1 contra 1 com você${selva ? ' na selva' : ''}.`);
    const k = JANELA[re2.chave], h = k && habs[re2.id]?.find(x => x.k === k && x.cd[0] >= CURTA);
    if (h) fazer.push(`${re2.nome} gastou ${h.nome} (${h.k})? São cerca de ${String(h.cd[0]).replace('.', ',')} s para ${selva ? 'gankar' : 'trocar ou chamar gank'}.`);
    const forte = comp && [nos.eu, nos.par].filter(c => c.controle >= 3 || eh(c, 'engage'));
    if (forte?.length) fazer.push(`${forte.map(c => c.nome).join(' e ')} ${forte.length > 1 ? 'têm' : 'tem'} controle para gank: combinem o momento antes de começar.`);
    if (veredito) fazer.push((selva ? {
      eles: 'O começo favorece eles: não invada nem dispute o rio sozinho; farme e responda do outro lado do mapa.', nos: `O começo favorece vocês: procure gank em ${re2.nome} e dispute o rio cedo.`, igual: 'O começo é equilibrado: só dispute o rio quando o seu meio puder chegar antes do deles.' } : {
      eles: 'O começo favorece eles: segure a rota perto da sua torre, deixe visão e responda aos ganks em vez de começar a briga.', nos: 'O começo favorece vocês: empurre a rota, combine um gank cedo e disputem o rio juntos.', igual: 'O começo é equilibrado: quem chegar primeiro na luta do rio leva vantagem, então avise quando sair da rota.' })[veredito.comeco]);
  }
  if (!linhas.length && !jogam.length && !fazer.length) return null;
  return { titulo: baixo ? 'Rota de baixo: 2 contra 2' : 'Sua dupla contra a deles', nos: de(nos).map(c => c?.id ?? null), eles: de(eles).map(c => c.id), veredito, linhas, juntos: { nos: sn, eles: se }, jogam, fazer };
}
