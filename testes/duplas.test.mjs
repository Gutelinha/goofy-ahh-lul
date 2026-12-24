import test from 'node:test';
import assert from 'node:assert/strict';
import { compararDupla, concluir, estiloDaDupla, momentos } from '../lib/duplas.mjs';
import { ROTA, SELVA, daRota, daSelva } from '../lib/jeito.mjs';

const c = (id, chave) => ({ id, chave, nome: chave }), J = c(1, 'Jinx'), S = c(2, 'Seraphine'), A = c(3, 'Samira'), L = c(4, 'Leona');
const conf = (win, play, vantagem = null) => ({ win, play, base: 0.5, rival: 0.5, vantagem }), sin = (win, play) => ({ win, play, a: 0.5, b: 0.5 });
const d = (x = {}) => ({ nos: { eu: S, par: J }, eles: { eu: L, par: A }, confrontos: { eu: conf(5000, 10000), par: conf(5000, 10000) }, sinergias: { nos: sin(0, 0), eles: sin(0, 0) }, ...x });

test('estilo da dupla vem do suporte e, sem ele, do atirador', () => {
  assert.equal(estiloDaDupla(A, L), 'entrada'); assert.equal(estiloDaDupla(J, S), 'poke'); assert.equal(estiloDaDupla(J, c(5, 'Braum')), 'protege');
  assert.equal(estiloDaDupla(A, c(6, 'Xis')), 'entrada'); assert.equal(estiloDaDupla(J, c(6, 'Xis')), null);
});
test('a mesma rota vista pelo suporte e pelo atirador da o mesmo resultado', () => {
  const x = { eu: conf(5300, 10000, 'eu'), par: conf(4900, 10000) }, s = { nos: sin(300, 500), eles: sin(200, 500) };
  const a = compararDupla('support', d({ confrontos: x, sinergias: s })), b = compararDupla('adc', d({ nos: { eu: J, par: S }, eles: { eu: A, par: L }, confrontos: { eu: x.par, par: x.eu }, sinergias: s }));
  assert.match(a.fases[0].txt, /terceira habilidade/); assert.match(b.fases[0].txt, /foguete/); // so o jeito de jogar muda com quem voce e
  assert.deepEqual({ ...a, fases: 0 }, { ...b, fases: 0 }); assert.deepEqual(a.nos, [1, 2]); assert.equal(a.veredito.comeco, 'nos'); assert.equal(a.veredito.lado, 'nos');
});
test('trocar os lados inverte o favorito', () => {
  const x = { eu: conf(5300, 10000), par: conf(5200, 10000) }, y = { eu: conf(4700, 10000), par: conf(4800, 10000) };
  const a = compararDupla('support', d({ confrontos: x })).veredito, b = compararDupla('support', { ...d({ confrontos: y }), nos: { eu: L, par: A }, eles: { eu: S, par: J } }).veredito;
  assert.equal(a.lado, 'nos'); assert.equal(b.lado, 'eles'); assert.ok(Math.abs(a.valor + b.valor - 1) < 1e-9);
});
test('incompleto: sem a dupla deles nao mostra; sem o parceiro mostra como eles jogam, sem veredito', () => {
  assert.equal(compararDupla('support', d({ eles: { eu: L, par: null } })), null);
  const r = compararDupla('support', d({ nos: { eu: S, par: null } }));
  assert.equal(r.veredito, null); assert.match(r.jogam[0], /Leona prende alguém e Samira/); assert.deepEqual(r.nos, [null, 2]);
});
test('nao se contradiz fora da rota de baixo e some quando nao ha o que dizer', () => {
  const k = (a, b) => [[0, a], [30, b], [35, b]], x = d({ confrontos: { eu: conf(5000, 10000, 'rival'), par: conf(5000, 10000) }, curvas: { 1: k(.5, .5), 2: k(.5, .5), 3: k(.48, .53), 4: k(.48, .53) } });
  assert.equal(compararDupla('mid', x).conclusao, 'Eles começam melhor: jogue perto da torre e com visão. Eles também crescem mais: só lutem com vantagem clara.');
  assert.match(compararDupla('support', x).conclusao, /eles também crescem mais/i);
  const nada = c(50, 'Xis'), z = d({ nos: { eu: null, par: null }, eles: { eu: nada, par: nada }, confrontos: { eu: conf(0, 0), par: conf(0, 0) } });
  assert.equal(compararDupla('mid', z), null);
});
test('janela de troca usa a recarga da habilidade certa', () => {
  const r = compararDupla('support', d({ habs: { 4: { l: [{ k: 'Q', nome: 'q', cd: [5] }, { k: 'E', nome: 'Zenith Blade', cd: [12] }] } } }));
  assert.ok(r.fazer.some(t => /Zenith Blade \(E\).*12 s/.test(t)));
});
test('outras rotas comparam com o parceiro, sem texto de rota de baixo', () => {
  const r = compararDupla('mid', d({ confrontos: { eu: conf(4500, 10000, 'rival'), par: conf(5000, 10000) } }));
  assert.deepEqual(r.jogam, ['Leona costuma começar a briga com E.']); assert.match(r.conclusao, /Eles começam melhor: jogue perto da torre/); assert.doesNotMatch(JSON.stringify(r), /dragão|atirador puder/);
  const s = compararDupla('jungle', d({ nos: { eu: { ...c(7, 'Vi'), controle: 3 }, par: S }, eles: { eu: c(8, 'Elise'), par: c(9, 'Zed') }, habs: { 9: { l: [{ k: 'W', nome: 'Living Shadow', cd: [20] }] } }, confrontos: { eu: { ...conf(4500, 10000, 'rival'), solo: 'rival' }, par: conf(5000, 10000) } }));
  assert.match(s.conclusao, /Eles começam melhor e Elise costuma ganhar o 1 contra 1: não lute sozinho/); assert.doesNotMatch(s.conclusao, /torre/); assert.equal(s.fases[0].quando, 'Primeiros ganks'); assert.match(s.fazer[0], /Zed gastou Living Shadow.*20 s para gankar/);
  assert.match(s.fazer[1], /Vi tem controle para gank: combinem o momento/); assert.match(s.jogam.join(), /Elise tem controle/);
});
test('a conclusao nunca manda fazer duas coisas opostas', () => {
  for (const rota of ['top', 'jungle', 'mid', 'adc', 'support']) for (const lado of ['nos', 'eles', 'igual']) for (const comeco of ['nos', 'eles', 'igual']) for (const solo of ['eu', 'rival', null]) for (const ritmo of ['nos', 'eles', 'igual', null]) {
    const x = concluir(rota, { lado, comeco, solo, ritmo, rival: 'Zed', par: 'Vi', outro: 'Elise' }), onde = JSON.stringify({ rota, lado, comeco, solo, ritmo, x });
    assert.doesNotMatch(x, /undefined|null|\.\.|\. e |  /, onde); assert.match(x, /^[A-Z].*\.$/, onde); assert.ok(x.length < 230, onde);
    const cedo = /procure a luta cedo|usem isso para|empurre a onda e chame|dispute o rio e a selva/.test(x), espera = /perto da torre|não lute sozinho|não invada|empatado já é bom|não aceitem/.test(x);
    assert.ok(!(cedo && espera), onde);
    if (rota === 'adc' || rota === 'support') assert.doesNotMatch(x, /1 contra 1/, onde);
    if (rota === 'jungle') assert.doesNotMatch(x, /torre/, onde);
  }
});
test('o estilo da dupla nao manda forcar luta quando o começo e deles', () => {
  const forca = { nos: { eu: L, par: A }, eles: { eu: c(5, 'Lulu'), par: J } };
  assert.match(compararDupla('support', d(forca)).fazer.join(), /Forcem luta cedo/);
  assert.doesNotMatch(compararDupla('support', d({ ...forca, confrontos: { eu: conf(5000, 10000, 'rival'), par: conf(5000, 10000) } })).fazer.join(), /Forcem luta cedo/);
});
test('o seu campeao: guarda a defesa para a ameaca deles, avisa da ultimate e cita o primeiro item', () => {
  const Z = c(26, 'Zilean'), habs = { 26: { nomes: { Q: 'Time Bomb', W: 'Rewind', E: 'Time Warp', R: 'Chronoshift' } }, 4: { nomes: { E: 'Zenith Blade' } } };
  const [a, b, e] = momentos('support', Z, [L, J], { habs, ritmo: 'eles', item: 'Locket' });
  assert.equal(a.txt, 'Junte duas bombas de Time Bomb (Q), com Rewind (W) no meio, para atordoar. Guarde Time Warp (E) para quando Leona usar Zenith Blade (E).');
  assert.match(b.txt, /^Chronoshift \(R\) salva/); assert.equal(e.txt, 'Feche Locket primeiro. Chamem luta no dragão antes que eles cresçam.');
  assert.match(momentos('support', Z, [c(90, 'Malzahar'), J])[1].txt, /suprime seu carry com a ultimate/);
  assert.match(momentos('mid', Z, [c(90, 'Malzahar'), c(8, 'Elise')])[1].txt, /Do outro lado, Malzahar suprime você com a ultimate\.$/);
  assert.match(momentos('support', Z, [c(5, 'Lulu'), J])[0].txt, /Guarde E para quando Lulu usar W\.$/); // sem os nomes, vale a tecla
});
test('campeao fora da tabela ainda recebe o que vale para qualquer um', () => {
  const f = momentos('top', c(999, 'Novo'), [c(998, 'Outro')]); assert.deepEqual(f.map(x => x.quando), ['Depois da primeira volta']);
  assert.equal(momentos('jungle', c(1, 'Jinx'), [L])[0].quando, 'Nível 6'); assert.equal(daRota('constructor'), null); assert.equal(daSelva('toString'), null);
});
test('tabela por campeao: formato certo e sem mandar gastar o que manda guardar', () => {
  for (const [k, v] of Object.entries(ROTA)) {
    assert.match(v, /^(-|[QWE]) (-|[QWE]) (-|[QWE]) \| [^|]+ \| [^|]+$/, k); const x = daRota(k);
    if (x.guarda) assert.ok(!x.troca.includes(`{${x.guarda}}`), k);
    assert.ok(!x.troca.includes('{R}') || k === 'Karma', k);
  }
  for (const [k, v] of Object.entries(SELVA)) { assert.match(v, /^[^|]+ \| [^|]+$/, k); assert.ok(!daSelva(k).troca.includes('{R}'), k); }
  for (const v of [...Object.values(ROTA), ...Object.values(SELVA)]) assert.doesNotMatch(v.replace(/\{[QWER]\}/g, 'x'), /[{}]|\.$|  /, v);
});
