import test from 'node:test';
import assert from 'node:assert/strict';
import { compararDupla, estiloDaDupla } from '../lib/duplas.mjs';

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
  assert.deepEqual(a, b); assert.deepEqual(a.nos, [1, 2]); assert.equal(a.veredito.comeco, 'nos'); assert.equal(a.veredito.lado, 'nos');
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
  assert.equal(compararDupla('mid', x).fazer.length, 1); assert.ok(compararDupla('support', x).fazer.some(t => /cresce mais/.test(t)));
  assert.equal(compararDupla('mid', d({ nos: { eu: S, par: null }, confrontos: { eu: conf(0, 0), par: conf(0, 0) } })), null);
});
test('janela de troca usa a recarga da habilidade certa', () => {
  const r = compararDupla('support', d({ habs: { 4: [{ k: 'Q', nome: 'q', cd: [5] }, { k: 'E', nome: 'Zenith Blade', cd: [12] }] } }));
  assert.ok(r.fazer.some(t => /Zenith Blade \(E\).*12 s/.test(t)));
});
test('outras rotas comparam com o parceiro, sem texto de rota de baixo', () => {
  const r = compararDupla('mid', d({ confrontos: { eu: conf(4500, 10000, 'rival'), par: conf(5000, 10000) } }));
  assert.equal(r.jogam.length, 0); assert.match(r.fazer.at(-1), /favorece eles: segure a rota/);
  const s = compararDupla('jungle', d({ nos: { eu: { ...c(7, 'Vi'), controle: 3 }, par: S }, eles: { eu: c(8, 'Elise'), par: c(9, 'Zed') }, habs: { 9: [{ k: 'W', nome: 'Living Shadow', cd: [20] }] }, confrontos: { eu: { ...conf(4500, 10000, 'rival'), solo: 'rival' }, par: conf(5000, 10000) } }));
  assert.match(s.fazer.at(-1), /não invada/); assert.doesNotMatch(s.fazer.join(), /segure a rota/); assert.match(s.fazer[0], /Zed gastou Living Shadow.*20 s para gankar/);
  assert.match(s.fazer[1], /Vi tem controle para gank: combinem o momento/); assert.match(s.jogam.join(), /Elise tem controle.*Elise costuma ganhar o 1 contra 1/);
});
