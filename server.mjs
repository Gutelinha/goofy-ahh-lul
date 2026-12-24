import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import * as D from './lib/dados.mjs';
import * as M from './lib/motor.mjs';
import { perfilDeItens } from './lib/conselhos.mjs';
import * as Di from './lib/dicas.mjs';
import { compararDupla } from './lib/duplas.mjs';
import * as L from './lib/lcu.mjs';
import * as Diario from './lib/diario.mjs';
import * as Pref from './lib/preferencias.mjs';
import * as J from './lib/janela.mjs';
import * as C from './lib/conjunto.mjs';
import { arrumar, mesmoPar, teclaDoFlash, SMITE } from './lib/teclas.mjs';

const PORTA = Number(process.env.PORTA) || 4747;
const E = { base: null, meta: null, rotas: {}, perfil: null, progresso: null, erro: null, uso: 0, quer: null, patchEm: 0 };
const IDIOMAS = /^[a-z]{2}_[A-Z]{2}$/, NOME = { top: 'Topo', jungle: 'Selva', mid: 'Meio', adc: 'Atirador', support: 'Suporte' };
const falha = (status, msg) => Object.assign(new Error(msg), { status });

const rotaPrincipal = async () => await Pref.principal() ?? await Diario.rotaMaisJogada() ?? 'support';
const fresca = p => E.rotas[p]?.f === D.FORMATO && E.rotas[p].patch === E.base?.patch && Date.now() - E.rotas[p].em < D.VALIDADE;
const emUso = async () => Date.now() - E.uso < 120e3 || (await L.estado()).conectado;

// Baixa primeiro a rota pedida na tela, depois a principal e por fim as outras; so com o LoL ou a pagina abertos.
let atualizando = null;
const atualizar = () => atualizando ??= (async () => {
  try {
    if (!E.base || Date.now() - E.patchEm > 1800e3) {
      const lang = await L.idioma().catch(() => null) ?? (await D.ler('idioma'))?.lang ?? 'pt_BR', patch = await D.patchAtual();
      if (E.base?.patch !== patch || E.base.lang !== lang) {
        E.base = await D.base(patch, IDIOMAS.test(lang) ? lang : 'pt_BR'); await D.gravar('idioma', { lang });
      }
      E.patchEm = Date.now(); D.limparCache();
    }
    E.meta = await D.meta(E.base);
    for (const p of M.POSICOES) E.rotas[p] ??= (await D.rotaSalva(E.base, p)).dados ?? undefined;
    const principal = await rotaPrincipal(), falhou = new Set(); let erro = null;
    const proxima = () => [E.quer, principal, ...M.POSICOES].find(p => p && !falhou.has(p) && !fresca(p));
    for (let p; (p = proxima()) && await emUso();) {
      try { E.rotas[p] = await D.carregarRota(E.base, E.meta.posicoes, p, (feito, total) => { E.progresso = { rota: p, feito, total }; }); }
      catch (e) { falhou.add(p); erro = e.message; }
    }
    E.erro = erro;
  } catch (e) { E.erro = e.message; console.error('Atualização falhou:', e.message); }
  finally { E.progresso = null; atualizando = null; }
})();
// De minuto em minuto: barato quando esta tudo em dia, e tenta de novo se a internet ainda nao tinha subido.
const conferir = async () => { if (!E.base || !E.meta || E.erro || Date.now() - E.patchEm > 1800e3 || (M.POSICOES.some(p => !fresca(p)) && await emUso())) atualizar(); };

const rotaDe = c => { if (!M.POSICOES.includes(c?.rota)) throw falha(400, 'Rota inválida.'); return c.rota; };
function dadosDa(rota) {
  if (!E.base || !E.meta) throw falha(503, 'Ainda baixando os dados.');
  if (!fresca(rota)) { E.quer = rota; atualizar(); }
  if (!E.rotas[rota]) throw falha(503, `Baixando os dados de ${NOME[rota]}. Leva alguns segundos…`);
  return { champs: E.base.champs, posicoes: E.meta.posicoes, ...E.rotas[rota], rota };
}

let perfilEm = 0;
async function perfil() {
  if (Date.now() - perfilEm > 600e3) {
    try { E.perfil = await L.perfil(); perfilEm = Date.now(); await D.gravar('perfil', E.perfil); }
    catch { E.perfil ??= await D.ler('perfil'); }
  }
  return E.perfil;
}

const limpar = o => Object.fromEntries(M.POSICOES.map(p => [p, Number(o?.[p]) || 0]).filter(([, id]) => E.base.champs[id]));

async function estado(q) {
  const s = await L.estado();
  if (s.fase !== 'ChampSelect' || !E.meta) return s;
  const { aliados, inimigos, ...resto } = s, eu = aliados.find(a => a.eu), pedida = M.POSICOES.includes(q.get('rota')) ? q.get('rota') : null, doCliente = eu?.pos ?? null;
  // Vale a rota do cliente, a menos que a pessoa tenha trocado na tela; ai quem estava nela fica com a sua.
  const rota = (q.get('f') === '1' ? pedida : null) ?? doCliente ?? await rotaPrincipal();
  if (eu && rota !== eu.pos) { const outro = aliados.find(a => a !== eu && a.pos === rota); if (outro) outro.pos = eu.pos; eu.pos = rota; }
  await Pref.verFlash(teclaDoFlash(s.feiticos)).catch(() => { });
  const fixos = {};
  for (const a of aliados) if (a.pos) fixos[a.pos] = a.id || -1;
  const time = M.deduzirPosicoes(aliados.filter(a => !a.pos && a.id).map(a => a.id), E.meta.posicoes, fixos);
  for (const p of M.POSICOES) if (time[p] === -1) delete time[p];
  return { ...resto, teclaFlash: await Pref.teclaFlash(), rota, doCliente, travado: !!eu?.travado, aliados: time, inimigos: M.deduzirPosicoes(inimigos.map(i => i.id), E.meta.posicoes) };
}

async function analise(c) {
  const est = dadosDa(rotaDe(c)), aliados = limpar(c.aliados), inimigos = limpar(c.inimigos), bans = (Array.isArray(c.bans) ? c.bans : []).map(Number);
  const p = await perfil();
  // Antes de escolher, os alertas valem para qualquer campeao da rota.
  const b = E.base, alertas = Di.alertas(M.lerComp(aliados, inimigos, b.champs, est.rota), { eu: null, nomeItem: i => b.nomes[i], nomeFeitico: i => b.feiticos[i].nome });
  return { rota: est.rota, alertas, picks: M.recomendarPicks(est, { aliados, inimigos, bans }, p, { soMeus: !!c.soMeus, maestria: !!c.maestria }), temPerfil: !!p,
    bansTrio: Array.isArray(c.trio) ? M.bansDoTrio(est, c.trio.map(Number), new Set([...bans, ...Object.values(inimigos), ...Object.values(aliados)])) : [] };
}

// Sua dupla contra a deles, com os dados das duas rotas envolvidas.
async function dupla(est, id, aliados, inimigos, curvas, item) {
  const b = E.base, { rota } = est, par = M.PARCEIRO[rota], op = E.rotas[par], c = i => b.champs[i] ?? null, taxa = (p, i) => { const x = est.posicoes[p]?.[i]; return x ? x.win / x.play : 0.5; };
  const ids = { nos: { eu: id, par: aliados[par] }, eles: { eu: inimigos[rota], par: inimigos[par] } };
  if (!c(ids.eles.eu) || !c(ids.eles.par)) return null;
  const vant = (p, a, r) => c(a) && c(r) && a !== r ? D.guia(b, p, a, r).catch(() => null) : null;
  const [ve, vp, ...hs] = await Promise.all([vant(rota, ids.nos.eu, ids.eles.eu), vant(par, ids.nos.par, ids.eles.par), ...[id, ids.eles.eu, ids.eles.par].map(i => D.habilidades(b, i).then(h => [i, h]).catch(() => null))]);
  const conf = (p, m, a, r, g) => ({ ...(m?.[a]?.[r] ?? { play: 0, win: 0 }), base: taxa(p, a), rival: taxa(p, r), vantagem: g?.vantagem ?? null, solo: g?.solo ?? null });
  const sin = x => ({ ...(est.sinergia[x.par]?.[x.eu] ?? { play: 0, win: 0 }), a: taxa(rota, x.eu), b: taxa(par, x.par) });
  return compararDupla(rota, { item, nos: { eu: c(ids.nos.eu), par: c(ids.nos.par) }, eles: { eu: c(ids.eles.eu), par: c(ids.eles.par) }, curvas, habs: Object.fromEntries(hs.filter(Boolean)),
    confrontos: { eu: conf(rota, est.matriz, ids.nos.eu, ids.eles.eu, ve), par: conf(par, op?.matriz, ids.nos.par, ids.eles.par, vp) }, sinergias: { nos: sin(ids.nos), eles: sin(ids.eles) } });
}

// O que cada inimigo costuma comprar na rota dele, contra o rival mais comum: diz quem junta armadura, vida, critico.
async function perfilDeles({ posicoes }, inimigos) {
  const b = E.base, l = await Promise.all(Object.entries(inimigos).filter(([p, i]) => b.champs[i] && posicoes[p]).map(async ([p, i]) => {
    const outro = Object.keys(posicoes[p]).map(Number).filter(o => o !== i && b.champs[o]).sort((x, y) => posicoes[p][y].play - posicoes[p][x].play)[0];
    return [i, await D.guia(b, p, i, outro).then(g => perfilDeItens(g.porItem, b.numeros)).catch(() => null)];
  }));
  return Object.fromEntries(l.filter(x => x[1]));
}

async function plano(c) {
  const rota = rotaDe(c), est = dadosDa(rota), aliados = limpar(c.aliados), inimigos = limpar(c.inimigos), id = Number(c.id), b = E.base, daRota = est.posicoes[rota];
  if (!b.champs[id]) throw falha(400, 'Campeão inválido.');
  const rival = inimigos[rota] && inimigos[rota] !== id ? inimigos[rota] : null;
  const serve = o => b.champs[o] && o !== id && o !== rival;
  let comuns = Object.entries(est.matriz[id] ?? {}).sort((x, y) => y[1].play - x[1].play).map(([o]) => Number(o)).filter(serve).slice(0, 6);
  if (!comuns.length) comuns = Object.keys(daRota).map(Number).filter(serve).sort((x, y) => daRota[y].play - daRota[x].play).slice(0, 3);
  const [perfil, tudo, doRival, ...gerais] = await Promise.all([perfilDeles(est, inimigos), D.geral(b, rota, id).catch(() => null), rival ? D.guia(b, rota, id, rival).catch(() => null) : null, ...comuns.map(o => D.guia(b, rota, id, o).catch(() => null))]);
  const ok = gerais.filter(Boolean), guias = doRival ? [doRival, ...ok] : ok, soma = (c, n) => M.somar(guias.map(g => g[c]), tudo?.[c], n);
  if (!guias.length) throw falha(502, 'O OP.GG não respondeu agora. Tente de novo.');
  const m = daRota[id], comp = { ...M.lerComp(aliados, inimigos, b.champs, rota), perfil }, sup = rota === 'support';
  const paginas = M.recomendarRunas(ok.flatMap(x => x.runas), doRival?.runas, m ? m.win / m.play : 0.5, rota).filter(x => M.perksValidos(x, b.runas));
  const partida = M.itensDaPartida(ok.flatMap(x => x.porItem), doRival?.porItem, comp, b.itens, guias.flatMap(x => x.itens)), botas6 = M.somar(guias.map(g => g.botas), [], 6), bota = M.botasDaPartida(botas6, comp), botasOpcoes = M.opcoesDeBotas(botas6, comp);
  const d = rival && est.matriz[id]?.[rival], wrRival = rival && daRota[rival] ? daRota[rival].win / daRota[rival].play : 0.5;
  // A mesma pessoa pode jogar em varias rotas: vale a curva da rota em que esta agora.
  const curvas = {};
  for (const o of [aliados, inimigos]) for (const [p, i] of Object.entries(o)) if (E.rotas[p]?.curvas?.[i]) curvas[i] = E.rotas[p].curvas[i];
  if (est.curvas?.[id]) curvas[id] = est.curvas[id];
  const olho = [rival, rota === 'support' ? inimigos.adc : rota === 'adc' ? inimigos.support : null].filter(i => b.champs[i]);
  const recargas = (await Promise.all(olho.map(i => D.habilidades(b, i).then(h => ({ id: i, l: h.l })).catch(() => null)))).filter(Boolean);
  const fora = new Set([...Object.values(inimigos), ...(Array.isArray(c.bans) ? c.bans : []).map(Number)]);
  const alertas = Di.alertas(comp, { eu: b.champs[id], nomeItem: i => b.nomes[i], nomeFeitico: i => b.feiticos[i].nome });
  const du = await dupla(est, id, aliados, inimigos, curvas, partida[0]?.nome);
  const dicas = Di.dicas(comp, { concluido: !!du?.conclusao, eu: b.champs[id], confronto: d ? { ...d, esperado: (m ? m.win / m.play : 0.5) - wrRival + 0.5 } : null, guia: doRival, selvaInimiga: b.champs[inimigos.jungle], partida, bota, itens: b.itens, componentes: b.componentes, curvas, nomeItem: i => b.nomes[i] });
  const usados = M.itensUsados(ok.flatMap(x => x.porItem), rota, doRival?.porItem), contraRival = M.maisContraRival(ok.flatMap(x => x.porItem), doRival?.porItem, comp), trocas = usados.filter(i => !partida.some(p => p.id === i.id) && !botas6.some(o => o.ids[0] === i.id)).map(i => ({ id: i.id, nome: i.nome, motivos: [contraRival(i.id), ...M.motivosDe(i.id, comp, b.itens)].filter(Boolean).slice(0, 2) }));
  const cenarios = Di.cenarios(comp, { eu: b.champs[id], usados, partida, itens: b.itens, botas: botasOpcoes, dicas, alertas });
  return { rota, id, rival, runas: paginas.map(x => ({ ...x, ajustes: M.ajustes(x, comp).filter(t => M.perksValidos({ ...x, perks: x.perks.with(t.indice, t.para) }, b.runas)) })),
    itens: soma('itens', 3), botas: soma('botas', 2), partida, bota, botasOpcoes, situacionais: trocas.sort((x, y) => !!y.motivos.length - !!x.motivos.length).slice(0, 8), recargas, dupla: du,
    feiticos: Di.feiticosDaPartida(M.somar(guias.map(g => g.feiticos), [], 30), comp), itensSup: sup ? soma('itensSup', 2) : [], iniciais: sup ? [] : M.somar(guias.map(g => g.iniciais), [], 2), ordem: tudo?.ordem ?? null, inicio: tudo?.inicio ?? null,
    dica: doRival?.dica ?? null, dicaEmIngles: !b.lang.startsWith('en') && Di.emIngles(doRival?.dica), alertas, dicas, cenarios, bans: M.sugerirBans(est, id, fora) };
}

// As tres acoes abaixo so rodam com um clique na pagina; nenhuma e chamada por tempo ou por mudanca de fase.
// A pagina manda [D, F] como mostrou; aqui o par tem de ser uma das opcoes do plano e o Flash fica na tecla em que esta.
async function usarFeiticos(c) {
  const par = Array.isArray(c.feiticos) ? c.feiticos.map(Number) : [], opcoes = (await plano(c)).feiticos?.opcoes ?? [];
  if (par.length !== 2 || par[0] === par[1] || !par.every(i => E.base.feiticos[i]) || !opcoes.some(o => mesmoPar(o.ids, par))) throw falha(400, 'Estes feitiços não estão mais entre as opções. Escolha de novo.');
  const r = await L.usarFeiticos((atual, pos) => {
    // Sem rota do cliente, quem esta com Golpear pode ser o cacador: nao tira sem a pessoa dizer a rota.
    if (atual?.includes(SMITE) && !par.includes(SMITE) && !c.forcada && (pos === null || pos === 'jungle')) throw falha(400, 'Você está com Golpear. Clique na sua rota antes de trocar os feitiços.');
    return arrumar(par, atual, teclaDoFlash(par)) ?? par;
  });
  await Pref.verFlash(teclaDoFlash(r.feiticos)).catch(() => { });
  return r;
}
async function criarConjunto(c) {
  const x = await plano(c), doMapa = new Set(E.base.itensDoMapa);
  return C.gravar(C.montar(x, E.base.champs[x.id], i => doMapa.has(i), { rival: E.base.champs[x.rival], receitas: E.base.receitas }));
}

const posicoes = () => { if (!E.meta) throw falha(503, 'Ainda baixando os dados.'); return E.meta.posicoes; };
const tela = { n: 0, visto: 0 };
// false: a janela que acabei de abrir ainda esta carregando, entao nao abre outra.
const abrirSePreciso = () => { const t = Date.now(); if (t - tela.visto < 4000) return true; if (t - tela.n < 10e3 && tela.visto < tela.n) return false; mostrar(); return true; };
const mostrar = () => J.abrirTela(`http://localhost:${PORTA}/?t=${tela.n = Date.now()}`);
const rotas = {
  'GET /api/preferencias': async () => Pref.ler(posicoes(), (await perfil())?.maestria, await rotaPrincipal()),
  'POST /api/preferencias': c => Pref.salvar(c, posicoes()),
  'GET /api/status': async () => ({ pronto: !!(E.base && E.meta), app: VERSAO, patch: E.base?.patch, progresso: E.progresso, erro: E.erro,
    rotas: Object.fromEntries(M.POSICOES.filter(p => E.rotas[p]).map(p => [p, { em: E.rotas[p].em, versao: E.rotas[p].versao, falhas: E.rotas[p].falhas }])) }),
  'GET /api/base': async () => { const pos = posicoes(); return { ...E.base, porPosicao: Object.fromEntries(M.POSICOES.map(p => [p, Object.keys(pos[p]).map(Number)])) }; },
  // Sem "rota" e pagina da versao anterior, que nao vale como tela aberta.
  // A pagina avisa se esta visivel; paginas antigas escondidas recebem ordem de fechar.
  'GET /api/estado': async (c, q) => { const t = q.has('rota') ? Number(q.get('t')) || 0 : -1; if (q.get('v') === '1' && t >= tela.n) tela.visto = Date.now(); return { ...await estado(q), fechar: t < tela.n }; },
  'GET /api/inicio': async () => ({ ligado: J.inicioLigado() }), 'POST /api/inicio': c => J.definirInicio(!!c.ligar),
  'POST /api/encerrar': async () => { setTimeout(() => process.exit(0), 300); return { ok: true }; },
  'GET /api/diario': Diario.ver, 'POST /api/diario': async () => { await Diario.coletar(); return Diario.ver(); }, 'POST /api/analise': analise, 'POST /api/plano': plano,
  'POST /api/feiticos': usarFeiticos, 'POST /api/conjunto': criarConjunto, 'POST /api/aceitar': () => L.aceitarPartida(),
  'POST /api/runas': async c => {
    const x = { nome: String(c.nome ?? '').slice(0, 25), principal: c.principal, secundaria: c.secundaria, perks: c.perks };
    if (!E.base || !M.perksValidos(x, E.base.runas)) throw falha(400, 'Página de runas inválida.');
    return L.aplicarRunas(x);
  },
};

const VERSAO = JSON.parse(await fs.readFile(path.join(import.meta.dirname, 'package.json'), 'utf8')).version;
// So estes arquivos saem para a pagina; nenhum caminho e montado a partir da URL.
const ARQUIVOS = { '/': ['public/index.html', 'text/html'], '/estilo.css': ['public/estilo.css', 'text/css'], '/app.js': ['public/app.js', 'text/javascript'], '/teclas.mjs': ['lib/teclas.mjs', 'text/javascript'], '/logo.svg': ['public/logo.svg', 'image/svg+xml'],
  '/fontes/titulo.woff2': ['public/fontes/titulo.woff2', 'font/woff2'], '/fontes/texto.woff2': ['public/fontes/texto.woff2', 'font/woff2'] };
const HOSTS = [`127.0.0.1:${PORTA}`, `localhost:${PORTA}`];
const servidor = http.createServer(async (q, r) => {
  const sair = (st, corpo, tipo = 'application/json') => { r.writeHead(st, { 'Content-Type': tipo + '; charset=utf-8', 'Cache-Control': 'no-store' }); r.end(tipo === 'application/json' ? JSON.stringify(corpo) : corpo); };
  // So esta maquina e so esta pagina: outro site aberto no navegador nao mexe nas suas runas.
  if (!HOSTS.includes(q.headers.host) || (q.headers.origin && !HOSTS.some(h => q.headers.origin === 'http://' + h))) return sair(403, { erro: 'origem não permitida' });
  try {
    const rota = q.url.split('?')[0];
    if (q.method === 'GET' && Object.hasOwn(ARQUIVOS, rota)) return sair(200, await fs.readFile(path.join(import.meta.dirname, ARQUIVOS[rota][0])), ARQUIVOS[rota][1]);
    const fn = rotas[`${q.method} ${rota}`];
    if (!fn) return sair(404, { erro: 'não existe' });
    const parado = Date.now() - E.uso > 120e3; E.uso = Date.now(); if (parado) conferir();
    let corpo = {};
    if (q.method === 'POST') {
      if (!q.headers['content-type']?.startsWith('application/json')) return sair(415, { erro: 'envie JSON' });
      let t = ''; for await (const d of q) { t += d; if (t.length > 20000) return sair(413, { erro: 'grande demais' }); }
      try { corpo = JSON.parse(t) ?? {}; } catch { return sair(400, { erro: 'JSON inválido' }); }
    }
    sair(200, await fn(corpo, new URLSearchParams(q.url.split('?')[1] ?? '')));
  } catch (e) { sair(e.status >= 400 && e.status < 600 ? e.status : 500, { erro: e.message }); }
});
servidor.on('error', e => { if (e.code === 'EADDRINUSE') { console.log('Já está aberto em http://localhost:' + PORTA); if (process.argv.includes('--abrir')) J.abrirTela(`http://localhost:${PORTA}/?t=${Date.now()}`); } else { console.error(e.message); process.exitCode = 1; } });
servidor.listen(PORTA, '127.0.0.1', () => {
  console.log(`goofy ahh lul em http://localhost:${PORTA}`); if (process.argv.includes('--abrir')) mostrar();
  J.vigiarSelecao(abrirSePreciso, Pref.abrirNaPartida);
  Diario.vigiar();
  atualizar(); setInterval(conferir, 60e3);
});
