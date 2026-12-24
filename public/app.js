// Tela do goofy ahh lul. Uma pagina so: espera, selecao (ao vivo, a mao ou revendo), diario e ajustes.
// So conversa com o servidor local; quem fala com o cliente do LoL e o servidor.
// Runas, feiticos, conjunto de itens e aceite so saem daqui por um clique.
import { arrumar, mesmoPar, FLASH } from '/teclas.mjs';

// ---------- Constantes e utilidades
const TELA = Number(new URLSearchParams(location.search).get('t')) || 0;
const $ = id => document.getElementById(id);
const P = ['top', 'jungle', 'mid', 'adc', 'support'];
const RO = { top: 'Topo', jungle: 'Selva', mid: 'Meio', adc: 'Atirador', support: 'Suporte' };
const FRAGMENTO = { 5008: 'Força adaptativa', 5005: 'Velocidade de ataque', 5007: 'Aceleração', 5010: 'Velocidade de movimento', 5001: 'Vida por nível', 5011: 'Vida', 5013: 'Tenacidade' };
const EM_JOGO = ['GameStart', 'InProgress', 'Reconnect'], FIM = ['WaitForStats', 'PreEndOfGame', 'EndOfGame'];
const DD = 'https://ddragon.leagueoflegends.com/cdn/';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const pct = v => (v * 100).toFixed(1).replace('.', ',') + '%', n1 = v => v.toFixed(1).replace('.', ',');
const sinal = v => (v > 0 ? '+' : '') + n1(v), mil = n => n.toLocaleString('pt-BR'), cor = v => v > 0 ? 'bom' : v < 0 ? 'ruim' : '';
const maiuscula = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const dia2 = d => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const patchCurto = p => p.split('.').slice(0, 2).join('.');
// Falha de rede do Node vem em ingles e sem contexto.
const semRede = e => /fetch failed|aborted|timeout/i.test(e) ? 'sem resposta da internet' : String(e).replace(/\.$/, '');
const vazia = () => ({ ali: {}, ini: {}, bans: [] });

const img = (src, extra = '') => `<img src="${src}" alt="" ${extra}>`;
const cara = id => B.champs[id] ? img(`${DD}${B.patch}/img/champion/${B.champs[id].chave}.png`) : '';
const nome = id => esc(B.champs[id]?.nome ?? '?'); // ja sai escapado
const imgItem = id => img(`${DD}${B.patch}/img/item/${Number(id)}.png`);
const imgFeitico = id => img(`${DD}${B.patch}/img/spell/${B.feiticos[id]?.chave}.png`);
const nomeFeitico = id => esc(B.feiticos[id]?.nome);
const nomeRuna = id => esc(R[id]?.name ?? FRAGMENTO[id]);
const FRAG = { 5008: 'AdaptiveForce', 5005: 'AttackSpeed', 5007: 'CDRScaling', 5010: 'MovementSpeed', 5001: 'HealthScaling', 5011: 'HealthPlus', 5013: 'Tenacity' };
const imgFrag = id => FRAG[id] ? img(`${DD}img/perk-images/StatMods/StatMods${FRAG[id]}Icon.png`) : '';
// Arte grande do campeao. So a do Fiddlesticks tem o nome escrito de outro jeito no servidor da Riot.
const arte = id => { const c = B.champs[id]?.chave; return c ? img(`${DD}img/champion/centered/${c === 'Fiddlesticks' ? 'FiddleSticks' : c}_0.jpg`, 'class="arte"') : ''; };
// Todo texto do plano mora numa caixa com titulo; nada fica solto no painel.
const caixa = (titulo, corpo, classe = '') => `<section class="caixa ${classe}">${titulo ? `<h3>${titulo}</h3>` : ''}${corpo}</section>`;
// Texto de apoio recolhido; lembra se estava aberto no proximo desenho.
const abertos = new Set();
const recolhido = (id, titulo, corpo, classe = '') => `<details class="${classe}" data-guarda="${id}" ${abertos.has(id) ? 'open' : ''}><summary>${titulo}</summary>${corpo}</details>`;
const imgRuna = id => R[id] ? img(`${DD}img/${R[id].icon}`) : '';
const imgArvore = id => { const a = B.runas.find(x => x.id === id); return a?.icon ? img(`${DD}img/${a.icon}`) : '<i></i>'; };

// Troca o conteudo so quando muda e devolve o foco do teclado ao mesmo botao.
const desenhado = new WeakMap();
function por(el, html) {
  if (desenhado.get(el) === html) return;
  const a = document.activeElement, dentro = a !== el && el.contains(a);
  const chave = dentro && (a.id ? '#' + a.id : [...a.attributes].filter(x => x.name.startsWith('data-')).map(x => `[${x.name}="${CSS.escape(x.value)}"]`).join(''));
  desenhado.set(el, html); el.innerHTML = html;
  if (chave) el.querySelector(chave)?.focus({ preventScroll: true });
}
async function api(r, c) {
  let x;
  try { x = await fetch('/api/' + r, c ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) } : {}); }
  catch { throw Object.assign(Error('O programa não respondeu.'), { rede: true }); }
  const j = await x.json(); if (!x.ok) throw Error(j.erro); return j;
}

// ---------- Estado
let B = null, R = {};                 // base do patch; runas por id
let prefs = null;                     // rota principal e trio de cada rota
let st = null, es = null, falhas = 0; // ultimas respostas de /api/status e /api/estado; falhas de rede seguidas
let aba = 'partida', modo = null;     // modo da selecao fora do cliente: 'manual', 'rever' ou nada
let vivo = false, saindo = 0;         // selecao de verdade em andamento
let S = vazia();                      // comp na tela
let mao = { S: null, rota: null }, ultimaSel = null; // comp montada a mao; ultima selecao de verdade
let rota = 'support', forcada = false, trio = [], usar = false, banindo = false, travado = false;
let picks = [], alertasGerais = [], bansTrio = [], msgPicks = '', analisado = false, temPerfil = false, foco = null, focoManual = false, corrigido = null;
let plano = null, planoMsg = '', op = 0, trocas = {}, abaPlano = 'runas', aplicado = null;
let feitico = null, tecla = null, trocado = null; // feiticos: { de, ids } escolhido a mao; tecla respondida; ultimo pedido
let conjunto = null, aceite = null;               // ultimo pedido de conjunto de itens e de aceite
let maisPicks = false, maisAlertas = false, verOutras = false;
let seqA = 0, seqP = 0, chave = '';

const principal = () => prefs?.principal ?? 'support';
const temCampeao = s => !!s && (Object.keys(s.ali).length + Object.keys(s.ini).length) > 0;

// ---------- Qual tela mostrar
function telaAtual() {
  if (falhas >= 2) return 'encerrado';
  if (vivo) return 'selecao';
  if (es?.fase === 'ReadyCheck' && !modo) return 'achada'; // o tempo e curto: nao espera os dados
  if (!st || !es || (st.pronto && !B)) return null; // ainda sem resposta: nada, para nao piscar
  if (modo) return 'selecao';
  const f = es.fase, falta = !st.pronto || !st.rotas[principal()];
  if (EM_JOGO.includes(f)) return 'partida';
  if (falta && st.erro && !st.progresso) return 'erro';
  if (falta) return 'baixando';
  if (!es.conectado) return 'fechado';
  if (f === 'Matchmaking') return 'fila';
  if (FIM.includes(f)) return 'pos';
  return 'aberto';
}
function desenhar() {
  const t = telaAtual(), diario = aba === 'diario' && !!B;
  document.querySelectorAll('[data-tela]').forEach(b => b.dataset.tela === (diario ? 'diario' : 'partida') ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $('diario').hidden = !diario;
  $('selecao').hidden = diario || t !== 'selecao';
  $('espera').hidden = diario || !t || t === 'selecao';
  if (!diario) $('dica').hidden = true;
  $('selo').hidden = !vivo || falhas >= 2;
  if (vivo) por($('selo'), `<span class="ponto vivo" aria-hidden="true"></span>Ao vivo · ${banindo ? 'banindo' : travado ? 'travado' : 'escolhendo'}`);
  desenharAviso(t, diario);
  // Fora da tela de espera, a partida encontrada vira uma barra no topo.
  const barra = es?.fase === 'ReadyCheck' && falhas < 2 && (diario || t === 'selecao');
  $('barraAceite').hidden = !barra; por($('barraAceite'), barra ? `<span><strong>Partida encontrada</strong> ${textoAceite()}</span>${botaoAceite()}` : '');
  if (diario) return;
  if (t === 'selecao') desenharSelecao(); else if (t) desenharEspera(t);
}
function desenharAviso(t, diario) {
  let m = '';
  if (falhas >= 2) m = diario ? 'O programa foi fechado. Abra o goofy ahh lul de novo; esta tela volta sozinha.' : '';
  else if (st?.erro && t && t !== 'erro') m = `Não consegui atualizar (${semRede(st.erro)}). ${st.pronto ? 'Usando os últimos dados salvos.' : 'Tento de novo em 1 minuto.'}`;
  $('aviso').hidden = !m; $('aviso').textContent = m;
}

// ---------- Partida encontrada
const ACEITE = { aceita: 'Você aceitou. Esperando os outros jogadores.', recusada: 'Você recusou esta partida no cliente.', acabou: 'O tempo para aceitar acabou.' };
const textoAceite = () => esc(ACEITE[es.aceite] ?? aceite?.txt ?? 'Aceite por aqui ou no cliente do LoL.');
const botaoAceite = () => ACEITE[es.aceite] ? '' : `<button type="button" class="btn pri" data-aceitar ${aceite?.indo ? 'disabled' : ''}>${aceite?.indo ? 'Aceitando…' : 'Aceitar'}</button>`;
async function aceitarPartida() {
  if (aceite?.indo) return;
  aceite = { indo: true }; desenhar();
  try { const x = await api('aceitar', {}); aceite = null; if (es.fase === 'ReadyCheck') es.aceite = x.aceite; }
  catch (e) { aceite = { txt: e.message }; }
  desenhar();
}

// ---------- Tela de espera
const ESPERA = {
  baixando: ['claro', 'Preparando'], erro: ['ambar', 'Sem dados'], encerrado: ['', 'Programa fechado'],
  fechado: ['', 'Cliente fechado', 'Abra o League of Legends', 'Esta tela muda sozinha quando a seleção começar.'],
  aberto: ['vivo', 'Cliente conectado', 'Tudo pronto', 'Entre numa fila. A seleção aparece aqui sozinha.'],
  fila: ['vivo', 'Na fila', 'Procurando partida', 'Confira sua rota enquanto espera.'],
  achada: ['vivo', 'Na fila', 'Partida encontrada'],
  partida: ['vivo', 'Em partida', 'Bom jogo', 'O diário registra esta partida quando ela acabar.'],
  pos: ['vivo', 'Fim de jogo', 'Partida encerrada', 'Os números entram no diário em alguns minutos.'],
};
function desenharEspera(t) {
  let [ponto, rotulo, titulo, frase] = ESPERA[t];
  const p = principal(), pr = st?.progresso, minha = pr?.rota === p;
  if (t === 'encerrado') [titulo, frase] = ['O programa foi fechado', 'Abra o goofy ahh lul de novo. Esta tela volta sozinha.'];
  if (t === 'achada') frase = ACEITE[es.aceite] ?? aceite?.txt ?? 'Aceite por aqui ou no cliente do LoL.';
  if (t === 'erro') [titulo, frase] = ['Não consegui baixar os dados', `${maiuscula(semRede(st.erro))}. Tento de novo em 1 minuto.`];
  if (t === 'baixando') [titulo, frase] = !pr ? ['Preparando os dados', 'Buscando o patch atual. Na primeira vez leva cerca de 1 minuto.']
    : [`Baixando dados de ${RO[p]}`, minha ? `${pr.feito} de ${pr.total}` : `Terminando ${RO[pr.rota]} antes: ${pr.feito} de ${pr.total}`];
  por($('esperaRotulo'), `<span class="ponto ${ponto}" aria-hidden="true"></span>${rotulo}`);
  if ($('esperaTitulo').textContent !== titulo) $('esperaTitulo').textContent = titulo;
  if ($('esperaFrase').textContent !== frase) $('esperaFrase').textContent = frase;
  const barra = t === 'baixando' && pr;
  $('esperaBarra').hidden = !barra;
  if (barra) { $('esperaBarra').setAttribute('aria-valuemax', pr.total); $('esperaBarra').setAttribute('aria-valuenow', pr.feito); $('esperaBarra').firstElementChild.style.width = pr.feito / pr.total * 100 + '%'; }

  const comRota = !!prefs && !['partida', 'achada', 'encerrado'].includes(t);
  $('esperaRota').hidden = !comRota;
  if (comRota) por($('esperaRota'), `<h2 id="tRota">${prefs.escolhida ? 'Sua rota principal' : 'Qual é a sua rota principal?'}</h2><div class="seg" role="group" aria-labelledby="tRota">${P.map(x => `<button type="button" data-principal="${x}" aria-pressed="${x === p && !!prefs.escolhida}">${RO[x]}</button>`).join('')}</div>`);

  const d = ['aberto', 'fila'].includes(t) && dia ? esperaDiario(p) : '';
  $('esperaDiario').hidden = !d; por($('esperaDiario'), d);

  const montar = '<button type="button" class="btn grande" data-abrir="manual">Montar comp à mão</button>', rever = txt => ultimaSel ? `<button type="button" class="btn grande" data-abrir="rever">${txt}</button>` : '';
  por($('esperaAcoes'), t === 'achada' ? botaoAceite() : !B || t === 'encerrado' ? '' : t === 'partida' ? rever('Rever o plano da seleção') || montar : montar + rever('Rever a última seleção'));

  const r = st?.rotas?.[p];
  $('esperaRodape').textContent = t === 'encerrado' || !st?.patch ? '' : `Patch ${patchCurto(st.patch)}${r ? ` · dados de ${RO[p]} de ${quando(r.em)}` : ''}${pr && t !== 'baixando' ? ` · baixando ${RO[pr.rota]}: ${pr.feito} de ${pr.total}` : ''}`;
}
const quando = em => new Date(em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
function esperaDiario(p) {
  const f = dia.resumos[p]?.foco, j = dia.jogos[0], meta = j && dia.metas[j.pos].mortes;
  return (f ? `<div><small>Foco da próxima</small><b>${FOCO[f][0]}</b><p class="fraco">${dicaFoco(f, p)}</p></div>` : '')
    + (j ? `<button type="button" class="ultima" data-tela="diario">${cara(j.eu.c)}<span><small>Última partida</small><b>${j.venceu ? 'Vitória' : 'Derrota'} com ${nome(j.eu.c)}</b></span><span class="num"><b>${j.eu.k}/${j.eu.d}/${j.eu.a}</b><small>${j.eu.d} ${j.eu.d === 1 ? 'morte' : 'mortes'}, meta até ${meta}</small></span></button>` : '');
}
// A rota da espera e so a principal: nao mexe na comp nem consulta o plano, mas pede os dados dela primeiro.
async function escolherPrincipal(p) {
  prefs.principal = p; prefs.escolhida = true; filtro = p; desenhar();
  await api('preferencias', { principal: p }).catch(() => { });
  await api('analise', { rota: p }).catch(() => { });
  verStatus();
}

// ---------- Selecao: de onde vem a comp
function usarRota(p) {
  rota = p; if (prefs) ({ trio, usar } = prefs.rotas[p]);
  corrigido = null; focoManual = false; foco = null; plano = null; planoMsg = ''; picks = []; alertasGerais = []; bansTrio = []; msgPicks = ''; analisado = false;
  feitico = null; maisPicks = maisAlertas = verOutras = false; seqA++; seqP++;
}
function abrirSelecao(m) {
  const alvo = m === 'rever' ? ultimaSel : mao;
  if (m === 'manual') { alvo.S ??= vazia(); alvo.rota ??= principal(); }
  modo = m; aba = 'partida'; banindo = false; travado = m === 'rever' && !!alvo.travado;
  // Revendo logo depois da selecao, o plano ainda esta pronto na memoria.
  if (S !== alvo.S || rota !== alvo.rota || !plano) { usarRota(alvo.rota); S = alvo.S; mudou(); }
  desenhar(); scrollTo(0, 0);
}
function sairDaSelecao() { modo = null; desenhar(); lerDiario(); }

const corpo = () => ({ rota, aliados: S.ali, inimigos: S.ini, bans: S.bans, trio: usar ? trio : undefined, soMeus: !usar && $('soMeus').checked, maestria: $('maestria').checked });
// Com o trio ligado, so os seus tres disputam; se nenhum estiver livre, volta a lista geral.
const livres = () => usar ? picks.filter(p => trio.includes(p.id)) : picks, visiveis = () => { const t = livres(); return t.length ? t : picks; };

// O plano so abre com um campeao seu na comp ou quando voce clica numa opcao para espiar.
const comPlano = () => !!S.ali[rota] || focoManual;
function voltarAsOpcoes() { focoManual = false; foco = visiveis()[0]?.id ?? null; desenhar(); carregarPlano(); }

// A comp mudou: refaz a analise e o plano. A espera nunca passa por aqui.
async function mudou() {
  if (!vivo && !modo) return;
  desenhar();
  const n = ++seqA;
  try {
    const a = await api('analise', corpo()); if (n !== seqA) return;
    picks = a.picks; alertasGerais = a.alertas; bansTrio = a.bansTrio; temPerfil = a.temPerfil; msgPicks = ''; analisado = true;
    if (S.ali[rota]) { foco = S.ali[rota]; focoManual = false; } else if (!focoManual || !visiveis().some(p => p.id === foco)) { focoManual = false; foco = visiveis()[0]?.id ?? null; }
    desenhar(); carregarPlano();
  } catch (e) {
    if (n !== seqA) return;
    const pr = st?.progresso; msgPicks = e.message + (pr?.rota === rota ? ` ${pr.feito} de ${pr.total}.` : '');
    desenhar(); setTimeout(() => { if (n === seqA) { verStatus(); mudou(); } }, 1500);
  }
}
async function carregarPlano() {
  if (!foco) return;
  const n = ++seqP, id = foco;
  if (plano?.id !== id) { plano = null; planoMsg = ''; }
  verPlano();
  try {
    const x = await api('plano', { ...corpo(), id }); if (n !== seqP) return;
    if (JSON.stringify(x) !== JSON.stringify(plano)) { plano = x; op = 0; trocas = {}; }
    planoMsg = '';
  } catch (e) { if (n !== seqP) return; plano = null; planoMsg = e.message; }
  desenhar();
}
// "Este e o meu adversario": segura a correcao enquanto o campeao continuar no time inimigo.
function fixar() {
  if (!corrigido) return;
  const de = P.find(p => S.ini[p] === corrigido);
  if (!de) { corrigido = null; return; }
  if (de === rota) return;
  const v = S.ini[rota]; S.ini[rota] = corrigido; if (v) S.ini[de] = v; else delete S.ini[de];
}

// ---------- Selecao: desenho
function desenharSelecao() {
  const manual = !vivo && modo === 'manual', rever = !vivo && modo === 'rever';
  $('barraModo').hidden = vivo;
  if (!vivo) por($('barraModo'), rever ? '<strong>Plano da última seleção</strong><span class="fraco">Como estava quando a seleção terminou.</span><button type="button" class="btn" data-voltar>Voltar</button>'
    : `<strong>Modo manual</strong><div class="bans"><span>Bans</span>${S.bans.map(i => B.champs[i] ? `<button type="button" data-ban="${i}" title="Tirar ${nome(i)}" aria-label="Tirar o ban de ${nome(i)}">${cara(i)}</button>` : '').join('')}<button type="button" class="btn" data-mais-ban>Adicionar</button></div><button type="button" class="btn txt" data-limpar>Limpar</button><button type="button" class="btn" data-voltar>Voltar</button>`);
  verTime('ali', S.ali, manual); verTime('ini', S.ini, manual);
  const deles = S.bansDeles ?? [], nossos = S.bansNossos ?? S.bans, bans = l => l.length ? `<span>Bans</span>${l.map(i => B.champs[i] ? `<span title="${nome(i)}" style="margin:0">${cara(i)}</span>` : '').join('')}` : '';
  por($('bansNos'), manual ? '' : bans(nossos)); por($('bansEles'), manual ? '' : bans(deles));
  por($('rotas'), P.map(p => `<button type="button" data-rota="${p}" aria-pressed="${p === rota}" ${rever ? 'disabled' : ''}>${RO[p]}</button>`).join(''));
  $('notaRota').textContent = !vivo ? '' : forcada ? 'rota escolhida por você' : es?.doCliente ? '' : 'o cliente não informou; confirme a sua rota';
  document.querySelector('.trio').hidden = document.querySelector('.filtros').hidden = rever; // revendo, a comp e so para consulta
  $('usarTrio').checked = usar;
  por($('trio'), trio.map((i, k) => B.champs[i] ? `<button type="button" data-trio="${k}" title="Trocar ${nome(i)}" aria-label="Trocar ${nome(i)}">${cara(i)}</button>` : '').join(''));
  $('soMeus').disabled = usar || !temPerfil; $('maestria').disabled = !temPerfil;
  const fora = (!usar && $('soMeus').checked) + !$('maestria').checked;
  $('abrirFiltros').textContent = 'Filtros' + (fora ? ` · ${fora}` : '');
  $('filtrosNota').textContent = !temPerfil ? 'Abra o cliente do LoL para usar estes filtros.' : usar ? 'Com "Só meus 3" ligado, valem os seus três.' : '';
  $('colunas').classList.toggle('escolha', !comPlano());
  verEsquerda(); verPlano();
}
function verTime(el, o, manual) {
  por($(el), P.map(p => {
    const id = o[p], eu = el === 'ali' && p === rota, corrige = vivo && el === 'ini' && id && p !== rota, tag = manual || corrige ? 'button' : 'div';
    const dentro = `${id ? cara(id) : `<span class="vazio" aria-hidden="true">${manual ? '+' : ''}</span>`}<b>${id ? nome(id) : 'Vazio'}</b><small>${eu ? 'Você' : RO[p]}</small>`;
    return `<${tag} class="slot ${eu ? 'eu' : ''}" ${tag === 'button' ? 'type="button"' : ''} ${manual ? `data-lado="${el}" data-pos="${p}"` : corrige ? `data-rival="${p}"` : ''} title="${corrige ? `Clique se ${nome(id)} for o seu adversário de rota` : id ? nome(id) : ''}">${dentro}</${tag}>`;
  }).join(''));
}

function verEsquerda() {
  // Bans: sobem durante os bans. Com o trio ligado, protegem os tres; senao, o campeao em foco.
  const doTrio = usar && bansTrio.length, doFoco = plano?.bans?.length && plano.id === foco, mostra = banindo ? doTrio || doFoco : doTrio && modo === 'manual';
  $('bansSug').hidden = !mostra; $('bansSug').classList.toggle('fim', !banindo);
  if (mostra) por($('bansSug'), `<div class="painel-cab"><h2>Bans sugeridos</h2><span>${doTrio ? 'para os seus 3' : (comPlano() ? 'para ' : 'se você for de ') + nome(plano.id)}</span></div>${doTrio
    ? bansTrio.map(b => `<div class="linha">${cara(b.id)}<span><b>${nome(b.id)}</b><small class="num">você vence: ${b.contra.filter(c => c.wr != null).map(c => nome(c.id) + ' ' + pct(c.wr)).join(' · ')}</small></span></div>`).join('')
    : plano.bans.map(b => `<div class="linha">${cara(b.id)}<span><b>${nome(b.id)}</b><small class="num">você vence ${pct(b.wr)} em ${mil(b.jogos)} jogos</small></span></div>`).join('')}`);
  verPicks(); verAlertas(); verDupla();
}

const POUCO = 30; // com menos jogos que isso a porcentagem engana: "0,0%" pode ser um jogo so
// Os motivos da nota, um por linha: o que e, o numero e quanto soma. O sinal nunca vai so na cor.
function motivos(p) {
  const linha = (rotulo, valor, pp, dica) => `<span class="motivo" title="${dica}"><span>${rotulo}</span><span class="num">${valor}${pp == null || n1(Math.abs(pp)) === '0,0' ? '' : ` <em class="${cor(pp)}">${sinal(pp)}</em>`}</span></span>`; // o que arredonda para zero nao informa nada
  return `<span class="motivos">${linha('Vitória', pct(p.wr), null, mil(p.jogos) + ' jogos')}${p.partes.map(x => {
    if (x.tipo === 'matchup' || x.tipo === 'sinergia') return x.jogos ? linha(x.tipo === 'matchup' ? 'Contra ' + nome(S.ini[rota]) : 'Com ' + nome(x.com), x.jogos < POUCO ? '<small>poucos jogos</small>' : pct(x.wr), x.pp, mil(x.jogos) + ' jogos. O sinal compara com o esperado pela força dos dois campeões.') : '';
    if (n1(Math.abs(x.pp)) === '0,0') return '';
    return x.tipo === 'maestria' ? linha('Sua maestria', '', x.pp, mil(x.pontos) + ' pontos') : linha(esc(maiuscula(x.motivos.join('; '))), '', x.pp, 'Estimativa deste app pela comp');
  }).join('')}</span>`;
}
// Na lista curta, so o que mais decide.
function resumoPick(p) {
  const l = p.partes.filter(x => ['matchup', 'sinergia'].includes(x.tipo) && x.jogos >= POUCO).map(x => `${x.tipo === 'matchup' ? 'contra ' + nome(S.ini[rota]) : 'com ' + nome(x.com)} ${pct(x.wr)}`), m = p.partes.find(x => x.tipo === 'maestria');
  return l.join(' · ') || `vitória ${pct(p.wr)}${m ? ` · maestria ${mil(m.pontos)}` : ''}`;
}
const TOPO = 3;
function verPicks() {
  const meu = S.ali[rota], fechado = travado && meu && !verOutras, escolhendo = !comPlano();
  let h = travado && meu ? `<div class="travou">${cara(meu)}<b>Você travou ${nome(meu)}</b><button type="button" class="btn txt" data-outras aria-expanded="${verOutras}">${verOutras ? 'Esconder' : 'Ver outras opções'}</button></div>` : '';
  if (!fechado) {
    const t = livres(), semTrio = usar && !t.length && picks.length, todos = visiveis(), l = todos.slice(0, maisPicks ? 10 : TOPO);
    if (!escolhendo && foco && !l.some(p => p.id === foco)) { const f = picks.find(p => p.id === foco); if (f) l.push(f); }
    const fora = usar && picks.length ? trio.filter(i => B.champs[i] && !t.some(p => p.id === i)) : [], tem = o => Object.values(o);
    const porque = i => S.bans.includes(i) ? 'banido' : tem(S.ini).includes(i) ? 'com o time inimigo' : tem(S.ali).includes(i) ? 'com um aliado' : `sem dados de ${RO[rota]} neste patch`;
    h += `<div class="painel-cab"><h2>${usar && !semTrio ? 'Qual dos seus 3 pegar' : temCampeao(S) ? 'Melhores para esta partida' : 'Melhores de ' + RO[rota]}</h2><span>${escolhendo && picks.length ? (vivo ? 'Escolha no cliente e o plano abre aqui' : 'Clique em um para ver o plano') : escolhendo ? '' : 'nota'}</span></div>`;
    if (msgPicks) h += `<p class="aviso-picks" role="status">${esc(msgPicks)}</p>`;
    else if (!picks.length) h += `<p class="aviso-picks">${!analisado ? 'Calculando…' : 'Nenhum campeão com esses filtros.'}</p>`;
    if (semTrio) h += '<p class="aviso-picks">Nenhum dos seus 3 está livre. Melhores alternativas:</p>';
    else if (usar && t.length > 1 && t[0].nota - t[1].nota < 0.5) h += `<p class="aviso-picks">${nome(t[0].id)} e ${nome(t[1].id)} estão praticamente empatados: vá com quem você se sente melhor.</p>`;
    const valor = p => `<span class="valor num ${cor(p.nota)}">${sinal(p.nota)}</span>`;
    const cartao = (p, i) => `<button type="button" class="cartao" data-pick="${p.id}"><span class="capa">${arte(p.id)}<span class="capa-txt"><span><small>${i ? i + 1 + 'ª opção' : 'Melhor opção'}</small><b>${nome(p.id)}</b></span><span class="nota-pick"><small>nota</small>${valor(p)}</span></span></span>${motivos(p)}<span class="ver">Ver runas e itens</span></button>`;
    const linha = p => `<button type="button" class="pick" data-pick="${p.id}" aria-pressed="${!escolhendo && p.id === foco}">${cara(p.id)}<span><b>${nome(p.id)}</b><span class="num">${resumoPick(p)}</span></span>${valor(p)}${!escolhendo && p.id === foco ? motivos(p) : ''}</button>`;
    const resto = (escolhendo ? l.slice(TOPO) : l).map(linha).join('') + fora.map(i => `<div class="pick fora">${cara(i)}<span><b>${nome(i)}</b>${porque(i)}</span></div>`).join('');
    if (escolhendo && l.length) h += `<div class="cartoes">${l.slice(0, TOPO).map(cartao).join('')}</div>`;
    if (resto) h += `<div class="lista-picks">${resto}</div>`;
    if (picks.length) h += `<div class="pe">${recolhido('ler', 'Como ler estes números', '<p>A nota é quantos pontos o pick fica acima (+) ou abaixo (−) de um pick médio. Vitórias são estatística do OP.GG, Esmeralda ou superior; o sinal ao lado compara com o esperado pela força dos campeões. Comp e maestria são estimativas deste app.</p>', 'ler')}${todos.length > TOPO ? `<button type="button" class="btn" data-mais-picks aria-expanded="${maisPicks}">${maisPicks ? 'Ver menos' : `Ver mais ${Math.min(10, todos.length) - TOPO}`}</button>` : ''}</div>`;
  }
  por($('picks'), h);
}

function verAlertas() {
  const escolhendo = !comPlano(), l = (escolhendo ? alertasGerais : plano?.alertas) ?? [], cheio = maisAlertas || travado, vis = cheio ? l : l.slice(0, 3);
  $('alertas').hidden = !l.length;
  por($('alertas'), `<div class="painel-cab"><h2>Cuidado com</h2></div><div class="alertas">${vis.map(a => `<div class="alerta">${cara(a.champ)}<div><strong>${nome(a.champ)}</strong><p>${esc(maiuscula(a.faz))}</p>${a.respostas.length ? `<div class="resp">${a.respostas.map(r => `<span>${r.feitico ? imgFeitico(r.feitico) : imgItem(r.item)}${esc(maiuscula(r.txt))}</span>`).join('')}</div>` : ''}${a.plano && (cheio || !a.respostas.length) ? `<p class="dica-plano">${esc(a.plano)}</p>` : ''}</div></div>`).join('')}</div>${l.length && !travado ? `<div class="pe"><button type="button" class="btn" data-mais-alertas aria-expanded="${maisAlertas}">${maisAlertas ? 'Ver menos' : l.length > 3 ? `Ver todos (${l.length})` : 'Ver detalhes'}</button></div>` : ''}`);
}

const LADO = { nos: ['bom', 'Vocês são favoritos'], eles: ['ruim', 'Eles são favoritos'], igual: ['', 'Dupla equilibrada'] }, COMECO = { nos: 'começo favorável a vocês', eles: 'começo favorável a eles', igual: 'começo equilibrado' };
function verDupla() {
  const du = comPlano() ? plano?.dupla : null, v = du?.veredito, caras = l => l.map(i => i ? cara(i) : '<i class="falta">?</i>').join('');
  $('dupla').hidden = !du; if (!du) return;
  por($('dupla'), `<div class="vs"><span>${caras(du.nos)}</span><b>${v ? `${LADO[v.lado][1]} <span class="num ${LADO[v.lado][0]}">${pct(v.valor)}</span>` : 'Sua dupla contra a deles'}</b><span>${caras(du.eles)}</span></div>
    ${v ? `<div class="placar" aria-hidden="true"><i class="${LADO[v.lado][0]}" style="width:${v.valor * 100}%"></i><i style="flex:1"></i></div>` : ''}
    <p class="nota" ${v ? '' : 'style="margin-top:8px"'}>${v ? `Estimativa ${rota === 'adc' || rota === 'support' ? '2 contra 2' : 'da dupla'} · ${COMECO[v.comeco]}` : du.nos.includes(null) ? 'Escolha a sua dupla completa para comparar.' : 'Poucos jogos desta dupla para estimar quem leva vantagem.'}</p>${du.conclusao ? `<p class="conclusao">${esc(du.conclusao)}</p>` : ''}`);
}

// ---------- Plano do campeao
// Durante a partida nada disso muda mais: revendo o plano, os botoes nao aparecem.
const podeAgir = () => !(modo === 'rever' && !vivo && EM_JOGO.includes(es?.fase));
const pagina = () => { const r = plano.runas[op]; return { ...r, perks: r.perks.map((x, i) => trocas[i] ?? x) }; };
function verPlano() {
  const el = $('plano'), x = plano, temRunas = !!x?.runas.length;
  const comItens = !!x?.partida.length && podeAgir() && !!es?.conectado, comAcao = temRunas && podeAgir() || comItens;
  const abre = !!foco && comPlano();
  el.hidden = !abre; $('selecao').classList.toggle('com-acao', abre && comAcao);
  if (!abre) return;
  const sub = !x ? '' : x.rival ? 'Runas contra ' + nome(x.rival) : 'Runas gerais, ainda sem adversário', feito = temRunas && aplicado?.chave === chavePagina() ? aplicado : null;
  let h = `${S.ali[rota] ? '' : '<button type="button" class="btn voltar" data-opcoes>‹ Voltar às opções</button>'}<div class="plano-cab">${cara(foco)}<div><h1>${nome(foco)}</h1><p>${sub}</p></div>${comAcao ? `<div class="acao"><div class="acao-botoes">${comItens ? botaoItens() : ''}${temRunas ? `<button type="button" class="btn pri" data-aplicar ${feito?.indo ? 'disabled' : ''}>${feito?.indo ? 'Aplicando…' : feito?.ok ? 'Runas aplicadas' : 'Aplicar runas'}</button>` : ''}</div><span role="status" class="${feito && !feito.ok && !feito.indo ? 'ruim' : 'fraco'}">${esc(feito?.txt)}</span>${comItens ? recadoItens() : ''}</div>` : ''}</div>`;
  if (!x) return por(el, h + (planoMsg ? `<p style="margin:20px 0 12px">${esc(planoMsg)}</p><button type="button" class="btn" data-denovo>Tentar de novo</button>` : '<p class="fraco" style="margin-top:20px" role="status">Buscando runas…</p>'));
  const imp = x.dicas.filter(d => d.alta).length, abas = [['runas', 'Runas'], ['itens', 'Itens'], ['jogo', `Como jogar${imp ? ` · ${imp} ${imp > 1 ? 'importantes' : 'importante'}` : ''}`]];
  h += `<div class="abas" role="group" aria-label="Partes do plano">${abas.map(([id, t]) => `<button type="button" data-aba-plano="${id}" aria-pressed="${id === abaPlano}">${t}</button>`).join('')}</div><div class="pilha">${{ runas: abaRunas, itens: abaItens, jogo: abaJogo }[abaPlano](x)}</div>`;
  h += recolhido('fonte', 'De onde vêm estes números', '<p>Vitórias, uso e jogos são estatística do OP.GG (Esmeralda ou superior). Motivos ligados à comp, alertas e cenários são regras deste app.</p>', 'ler fonte');
  por(el, h);
}

// As opcoes da linha aparecem apagadas ao lado da escolhida, como no cliente: da para conferir de relance.
function linhaRuna(id, i, arvore) {
  const l = arvore?.slots.find(s => s.runes.some(r => r.id === id))?.runes ?? [{ id }];
  return `<div class="runa varias ${i === 0 ? 'chave' : ''}" title="${esc((R[id]?.shortDesc ?? '').replace(/<[^>]+>/g, ''))}"><span class="opcs" aria-hidden="true">${l.map(r => `<span class="${r.id === id ? 'sim' : ''}">${imgRuna(r.id)}</span>`).join('')}</span><span>${nomeRuna(id)}${trocas[i] != null ? ' <span class="imp">trocada</span>' : ''}</span></div>`;
}
function abaRunas(x) {
  const teclas = l => `<span class="teclas">${l.map(k => `<kbd>${esc(k)}</kbd>`).join('<i aria-hidden="true">›</i>')}</span>`;
  const habil = !x.ordem && !x.inicio ? '' : caixa('Habilidades', `${x.ordem ? `<div class="dado"><span>Subir primeiro</span>${teclas(x.ordem)}</div>` : ''}${x.inicio ? `<div class="dado"><span>Níveis 1 a ${x.inicio.length}</span>${teclas(x.inicio)}</div>` : ''}`, 'habil');
  let h = '';
  if (x.runas.length) {
    const p = pagina(), taxa = r => { const doRival = r.confronto && (r.confronto.jogos >= POUCO || !r.geral), y = doRival ? r.confronto : r.geral; return !y ? '' : y.jogos < POUCO ? 'poucos jogos neste patch' : `${pct(y.wr)}${x.rival && !doRival ? ' no geral' : ''} · ${mil(y.jogos)} jogos`; };
    const usoDe = r => x.rival ? r.usoC : r.uso, rotuloOp = (r, i) => i === 0 ? 'Recomendada' : x.runas.every(o => usoDe(o) <= usoDe(r)) ? 'Mais usada' : `Opção ${i + 1}`;
    h += `<div class="opcoes" role="group" aria-label="Opções de runas">${x.runas.map((r, i) => `<button type="button" data-op="${i}" aria-pressed="${i === op}">${imgRuna(r.perks[0])}<span><b>${rotuloOp(r, i)}</b>${nomeRuna(r.perks[0])} + ${nomeRuna(r.secundaria)}<br><span class="num">${taxa(r)}</span></span></button>`).join('')}</div>`;
    const arv = id => B.runas.find(a => a.id === id), titulo = (id, papel) => `${imgArvore(id)}${nomeRuna(id)}<small>${papel}</small>`;
    const frag = i => `<div class="runa"><span class="opcs" aria-hidden="true"><span class="sim">${imgFrag(p.perks[i])}</span></span><span>${nomeRuna(p.perks[i])}${trocas[i] != null ? ' <span class="imp">trocado</span>' : ''}</span></div>`;
    h += `<div class="par tres">${caixa(titulo(p.principal, 'principal'), p.perks.slice(0, 4).map((r, i) => linhaRuna(r, i, arv(p.principal))).join(''))}${caixa(titulo(p.secundaria, 'secundária'), p.perks.slice(4, 6).map((r, i) => linhaRuna(r, i + 4, arv(p.secundaria))).join(''))}${caixa('Fragmentos', [6, 7, 8].map(frag).join(''))}</div>${habil}`;
    const aj = x.runas[op].ajustes;
    if (aj.length) h += `<div>${aj.map((a, i) => { const ja = trocas[a.indice] === a.para; return `<div class="ajuste"><span><span class="imp">Ajuste pela comp:</span> ${nomeRuna(a.de)} por <strong>${nomeRuna(a.para)}</strong>, ${esc(a.txt)}.</span><button type="button" class="btn" data-troca="${i}" aria-pressed="${ja}">${ja ? 'Desfazer' : 'Trocar'}</button></div>`; }).join('')}</div>`;
    const maior = Math.max(...x.runas.map(r => r.geral?.jogos ?? 0));
    if (maior < 200) h += `<p class="ajuste"><span><span class="imp">Amostra pequena:</span> só ${mil(maior)} jogos com a runa mais usada de ${nome(x.id)} em ${RO[rota]} neste patch. Use como ponto de partida.</span></p>`;
  } else h += caixa('Runas', '<p class="fraco">Sem amostra suficiente de runas para este campeão.</p>') + habil;
  return h + (x.feiticos?.opcoes.length ? blocoFeiticos(x.feiticos.opcoes) : '');
}
// A escolha feita a mao vale enquanto o par existir para este campeao; senao, volta a recomendada.
const parEscolhido = () => { const l = plano?.feiticos?.opcoes ?? []; return (feitico?.de === plano?.id && l.find(o => mesmoPar(o.ids, feitico.ids))) || l[0]; };
// O feitico cuja tecla perguntamos quando nao da para saber.
const emDuvida = par => par.includes(FLASH) ? FLASH : par[0];
// [D, F] como vai ficar, ou null se ainda falta a resposta.
function teclasDe(par) {
  const certo = arrumar(par, es?.feiticos, es?.teclaFlash); if (certo || !tecla) return certo;
  const a = emDuvida(par), b = par.find(i => i !== a); return tecla === 'D' ? [a, b] : [b, a];
}
function blocoFeiticos(l) {
  const o = parEscolhido(), nomes = p => p.map(nomeFeitico).join(' e ');
  let acao = '';
  if (vivo) {
    const certo = arrumar(o.ids, es?.feiticos, es?.teclaFlash), t = teclasDe(o.ids), ja = mesmoPar(o.ids, es?.feiticos), feito = mesmoPar(trocado?.ids, o.ids) ? trocado : null, a = emDuvida(o.ids);
    acao = `<div class="usar">${certo ? '' : `<span id="tTecla">${nomeFeitico(a)} no</span><div class="seg" role="group" aria-labelledby="tTecla">${['D', 'F'].map(k => `<button type="button" data-tecla="${k}" aria-pressed="${k === tecla}">${k}</button>`).join('')}</div>`}${t ? `<span class="teclas"><kbd>D</kbd> ${nomeFeitico(t[0])} · <kbd>F</kbd> ${nomeFeitico(t[1])}</span>` : ''}
      <button type="button" class="btn" data-usar-feiticos ${ja || !t || feito?.indo ? 'disabled' : ''}>${feito?.indo ? 'Trocando…' : ja ? 'Já está assim' : o.recomendada ? 'Usar feitiço recomendado' : 'Usar estes feitiços'}</button></div>${feito?.txt && !ja ? `<p class="ruim" role="alert">${esc(feito.txt)}</p>` : ''}`;
  }
  return `<div class="caixa"><div class="cab-acao"><h3>Feitiços</h3>${acao}</div><div class="opcoes" role="group" aria-label="Opções de feitiços">${l.map(x => `<button type="button" data-feitico="${x.ids.join()}" aria-pressed="${x === o}"><span class="dois">${x.ids.map(imgFeitico).join('')}</span><span><b>${nomes(x.ids)}</b>${x.recomendada ? '<span class="imp">Recomendado</span> · ' : ''}<span class="num">${x.para ? `${pct(x.uso)} levam ${nomeFeitico(x.para)}` : `par mais usado: ${pct(x.uso)}`}</span>${x.txt ? `<br>${esc(maiuscula(x.txt))}` : ''}</span></button>`).join('')}</div></div>`;
}
async function usarFeiticos() {
  const { ids } = parEscolhido(), feiticos = teclasDe(ids);
  if (trocado?.indo || !vivo || !feiticos) return;
  trocado = { ids, indo: true }; verPlano();
  try { const x = await api('feiticos', { ...corpo(), id: plano.id, forcada, feiticos }); trocado = null; if (es) es.feiticos = x.feiticos; }
  catch (e) { trocado = { ids, txt: 'Não deu: ' + e.message }; }
  verPlano();
}

function abaItens(x) {
  const linha = (id, n, m, bom) => `<div class="linha">${imgItem(id)}<span><b>${esc(n)}</b><small class="${bom ? 'bom' : ''}">${m}</small></span></div>`;
  const lista = l => l.ids.map((i, k) => `<span>${imgItem(i)}${esc(l.ids_names[k])}</span>`).join('');
  const itens = x.partida.length ? caixa('Para esta partida, em ordem', x.partida.map(i => linha(i.id, i.nome, maiuscula([i.primeiro ? `primeiro item mais comprado (${pct(i.uso)})` : '', esc(i.motivos.join('; '))].filter(Boolean).join('; ') || `base da build de ${nome(x.id)}`), i.motivos.length)).join('')) : '';
  const botas = x.botasOpcoes.length ? caixa('Botas pela situação', x.botasOpcoes.map(b => `<div class="linha">${imgItem(b.id)}<span><b>${esc(b.nome)}</b>${b.recomendada ? `<small class="${b.motivo ? 'bom' : ''}">${b.motivo ? `recomendada: ${esc(b.motivo)}` : 'recomendada: a mais usada'}</small>` : ''}<small>${b.se ? `Faça esta se ${esc(b.se)}. ` : ''}<span class="num">${pct(b.uso)} usam.</span></small></span></div>`).join('')) : '';
  const trocas = x.situacionais.filter(i => i.motivos.length).slice(0, 4), outras = trocas.length ? caixa('Também ajudam contra esta comp', trocas.map(i => linha(i.id, i.nome, esc(maiuscula(i.motivos.join('; '))), true)).join('')) : '';
  const comeco = [...x.itensSup.map(l => ['Item de suporte', l]), ...x.iniciais.map(l => ['Itens iniciais', l])];
  return `${itens || botas ? `<div class="par">${itens}${botas}</div>` : caixa('Itens', '<p class="fraco">Sem amostra suficiente de itens para este campeão.</p>')}
    ${outras}${comeco.length ? caixa(comeco[0][0] === 'Item de suporte' ? 'Item de suporte mais usado' : 'Itens iniciais mais usados', comeco.map(([, l]) => `<div class="itens">${lista(l)}</div>`).join('')) : ''}
    ${recolhido('builds', 'Builds mais usadas no geral', `<div style="margin-top:10px">${x.itens.map(l => `<div class="itens">${lista(l)}<span class="fraco num">${mil(l.play)} jogos</span></div>`).join('')}<div class="itens">${x.botas.map(lista).join('')}</div></div>`, 'caixa')}`;
}

// Vale tambem no modo manual; so precisa do cliente aberto. Mudou a comp, mudou o plano: o botao oferece atualizar.
const itensDaqui = () => conjunto?.de === plano ? conjunto : null;
const botaoItens = () => { const f = itensDaqui(); return `<button type="button" class="btn grande" data-conjunto ${f?.indo ? 'disabled' : ''}>${f?.indo ? 'Enviando…' : f?.ok ? 'Itens na loja' : conjunto?.ok && conjunto.de.id === plano.id ? 'Atualizar itens na loja' : 'Levar itens para a loja'}</button>`; };
const recadoItens = () => { const f = itensDaqui(); return `<span role="status" class="${f && !f.ok && !f.indo ? 'ruim' : 'fraco'}">${esc(f?.txt)}</span>`; };
async function criarConjunto() {
  const de = plano; if (conjunto?.indo) return;
  conjunto = { de, indo: true, txt: '' }; verPlano();
  try { const x = await api('conjunto', { ...corpo(), id: de.id }); conjunto = { de, ok: true, txt: `"${x.titulo}" ${x.acao}. No jogo, abra a loja e a aba Arsenais.` }; }
  catch (e) { conjunto = { de, txt: 'Não deu: ' + e.message }; }
  verPlano();
}

const GRUPO = { Rota: 'Rota', Build: 'Itens', Lutas: 'Lutas', Ritmo: 'Ritmo de jogo' };
function abaJogo(x) {
  const du = x.dupla, topicos = l => l.length > 1 ? `<ul>${l.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : `<p>${esc(l[0])}</p>`, icone = d => d.item ? imgItem(d.item) : d.champ ? cara(d.champ) : '<i aria-hidden="true">•</i>';
  const dado = (rotulo, s) => s ? `<div class="dado"><span>${rotulo}</span><span class="num"><b>${pct(s.wr)}</b> em ${mil(s.jogos)} jogos</span></div>` : '';
  let h = '';
  if (du) {
    const numeros = [...du.linhas.map(l => dado(`${nome(l.a)} contra ${nome(l.b)}`, l)), dado(du.nos.map(nome).join(' + ') + ' juntos', du.juntos.nos), dado(du.eles.map(nome).join(' + ') + ' juntos', du.juntos.eles)].join('');
    if (du.fases.length) h += caixa(`Como jogar de ${nome(x.id)} nesta rota`, `<dl class="fases">${du.fases.map(f => `<div><dt>${esc(f.quando)}</dt><dd>${esc(f.txt)}</dd></div>`).join('')}</dl>`);
    if (du.jogam.length || du.fazer.length) h += `<div class="par">${du.jogam.length ? caixa('Como eles jogam a rota', topicos(du.jogam)) : ''}${du.fazer.length ? caixa('O que fazer', topicos(du.fazer)) : ''}</div>`;
    if (numeros) h += caixa('A rota em números', numeros);
  }
  if (x.cenarios.length) h += caixa('Se acontecer', x.cenarios.map(c => `<div class="dicas">${icone(c)}<span><strong>Se ${esc(c.se)}:</strong> ${esc(c.faca)}</span></div>`).join(''));
  const grupos = Object.keys(GRUPO).map(g => [GRUPO[g], x.dicas.filter(d => d.g === g)]).filter(g => g[1].length);
  if (grupos.length) h += `<div class="par">${grupos.map(([g, l]) => caixa(g, l.map(d => `<div class="dicas">${icone(d)}<span>${d.alta ? '<span class="imp">Importante.</span> ' : ''}${esc(d.txt)}</span></div>`).join(''))).join('')}</div>`;
  if (x.recargas.length) h += `<div class="par">${x.recargas.map(r => caixa(`Recargas de ${nome(r.id)}`, `<div class="itens num">${r.l.map(s => `<span title="${esc(s.nome)}">${img(`${DD}${B.patch}/img/spell/${s.img}`)}${s.k} ${[...new Set(s.cd)].map(v => String(v).replace('.', ',')).join('/')} s</span>`).join('')}</div><p class="nota">Q, W e E no nível 1; R em cada nível. Sem contar aceleração.</p>`)).join('')}</div>`;
  if (x.dica) h += caixa(`Dica do OP.GG${x.dicaEmIngles ? ' (em inglês)' : ''}`, `<p ${x.dicaEmIngles ? 'lang="en"' : ''}>${esc(x.dica)}</p>`);
  if (x.bans.length && !banindo) h += caixa(`Bans que mais ajudam ${nome(x.id)}`, `<div class="itens">${x.bans.map(b => `<span>${cara(b.id)}${nome(b.id)} <span class="fraco num">você vence ${pct(b.wr)}</span></span>`).join('')}</div>`);
  return h || caixa('Como jogar', '<p class="fraco">As dicas aparecem quando o time inimigo começar a escolher.</p>');
}

const chavePagina = () => plano?.runas.length ? JSON.stringify([plano.id, pagina().perks]) : '';
async function aplicarRunas() {
  const p = pagina(), k = chavePagina();
  if (aplicado?.indo) return;
  aplicado = { chave: k, indo: true }; verPlano();
  try { const x = await api('runas', { nome: B.champs[plano.id].nome, principal: p.principal, secundaria: p.secundaria, perks: p.perks }); aplicado = { chave: k, ok: true, txt: `Página ${x.acao} e selecionada no cliente.` }; }
  catch (e) { aplicado = { chave: k, txt: 'Não deu: ' + e.message }; }
  verPlano();
}

// ---------- Diario
let dia = null, filtro = 'support', diaTxt = '', lendo = false, coletando = false;
const FOCO = {
  cedo: ['Sobreviver à fase de rotas', { support: 'Recue quando o caçador inimigo sumir do mapa e só entre em troca com o seu atirador junto.', adc: 'Recue quando o caçador inimigo sumir do mapa e só troque com o seu suporte junto. Perder uns minions custa menos que morrer.', jungle: 'Só invada ou entre em gank sabendo onde está o caçador inimigo e se a rota ao lado pode chegar antes.', todas: 'Recue quando o caçador inimigo sumir do mapa. Perder uns minions custa menos que morrer.' }],
  isoladas: ['Não morrer sozinho', { support: 'Faça visão com alguém por perto e volte para o time antes de o mapa escurecer.', jungle: 'Não entre sozinho na selva inimiga sem visão, principalmente depois dos 14 min.', todas: 'Só empurre rota lateral ou passe do rio se souber onde estão os inimigos.' }],
  objetivo: ['Estar vivo no objetivo', { support: 'No minuto antes de dragão ou Barão, pare de disputar arbusto sozinho: chegue cedo, com o time, e fique vivo até a luta.', jungle: 'No minuto antes de dragão ou Barão, evite gank arriscado: vivo, você disputa o objetivo com Golpear.', todas: 'No minuto antes de dragão ou Barão, pare de brigar por minion: empurre a rota e ande com o time.' }],
  mortes: ['Baixar o total de mortes', { todas: 'As mortes estão espalhadas. Antes de cada entrada, confira se o time consegue seguir.' }],
};
const dicaFoco = (f, p) => FOCO[f][1][p] ?? FOCO[f][1].todas;
const METRICA = { mortes: 'Mortes por jogo', cedo: 'Antes dos 14 min', isoladas: 'Isoladas', objetivo: 'Antes de objetivo deles' };
const TENDENCIA = { melhorou: '<span class="bom">melhorou</span>', piorou: '<span class="ruim">piorou</span>', estavel: 'dentro da oscilação normal' };

async function lerDiario(coletar) {
  if (lendo || !B) return; lendo = true; coletando = !!coletar;
  if (coletar) verDiario();
  try {
    dia = await api('diario', coletar ? {} : undefined); coletando = false;
    const t = JSON.stringify([dia.jogos.length, dia.jogos.filter(j => j.times).length, dia.erro, dia.pendentes, dia.coletando, Math.floor(Date.now() / 600e3)]); // o tempo atualiza o "há 2 horas"
    if (coletar || t !== diaTxt) { diaTxt = t; verDiario(); }
  } catch (e) { coletando = false; diaTxt = ''; if (!e.rede) por($('diario'), `<div class="painel">${esc(e.message)}</div>`); }
  lendo = false;
  if (aba !== 'diario') desenhar();
}
// Partidas recentes como num site de historico: resumo em cima, metas e campeoes ao lado, uma linha por partida.
const RECENTES = 20, PAGINA = 10;
let mostrando = PAGINA, abertas = new Set();
const somaDe = (l, f) => l.reduce((s, x) => s + f(x), 0), kda = (k, d, a) => ((k + a) / Math.max(1, d)).toFixed(2).replace('.', ',');
const relogio2 = s => Math.floor(s / 60) + 'min' + String(s % 60).padStart(2, '0');
function haQuanto(d) {
  const min = Math.max(0, Date.now() - d) / 60000, t = (n, um, varios) => `há ${n} ${n === 1 ? um : varios}`;
  return min < 60 ? t(Math.max(1, Math.round(min)), 'min', 'min') : min < 1440 ? t(Math.floor(min / 60), 'hora', 'horas') : min < 10080 ? t(Math.floor(min / 1440), 'dia', 'dias') : dia2(d);
}

function verDiario() {
  if (!dia) return por($('diario'), '<p class="fraco">Lendo o diário…</p>');
  const todas = filtro === 'todas', l = dia.jogos.filter(j => todas || j.pos === filtro), r = dia.resumos[filtro], metas = dia.metas[filtro], abas = [...P.filter(p => p === filtro || dia.resumos[p]), 'todas'];
  let h = `<div class="diario-cab"><h1>Diário</h1><div class="seg" role="group" aria-label="Rota">${abas.map(p => `<button type="button" data-filtro="${p}" aria-pressed="${p === filtro}">${p === 'todas' ? 'Todas as rotas' : RO[p]}</button>`).join('')}</div><button type="button" class="btn" data-coletar ${coletando ? 'disabled' : ''}>${coletando ? 'Buscando…' : 'Buscar partidas novas'}</button></div>`;
  if (dia.erro) h += `<p class="aviso">Não li o cliente agora (${esc(dia.erro)}). Mostrando o que já está guardado.</p>`;
  if (dia.pendentes) h += `<p class="aviso">${dia.pendentes} partida(s) ainda sem detalhes no cliente. Tento de novo sozinho.</p>`;
  if (!r) return por($('diario'), h + '<section class="painel foco"><h2 style="margin-top:0">Nenhuma partida aqui ainda</h2><p class="fraco">Com o programa e o cliente abertos, elas entram sozinhas depois de cada jogo.</p></section>');
  h += `<div class="hist"><div class="hist-lado">${painelFoco(r)}${painelMetas(r, metas, todas)}${painelCampeoes(l)}${painelRotas()}</div><div class="hist-lista">${painelRecentes(l, metas)}
    <section class="partidas" aria-label="Partidas">${l.slice(0, mostrando).map(j => partida(j, todas)).join('')}</section>${l.length > mostrando ? `<button type="button" class="btn" data-maispartidas>Ver mais ${Math.min(PAGINA, l.length - mostrando)}</button>` : ''}
    ${recolhido('contas', 'Como estas contas são feitas', '<p>Isolada: nenhum aliado morreu 15 s antes ou depois. Antes de objetivo: o inimigo pegou dragão, Barão ou similar até 1 min depois. As metas são sugestões deste app. Tudo fica só neste PC, em dados/diario.json.</p>', 'painel ler')}</div></div>`;
  por($('diario'), h);
}
const painelFoco = r => `<section class="painel foco"><small>Foco da próxima</small><h2>${r.foco ? FOCO[r.foco][0] : 'Manter o ritmo'}</h2><p class="fraco">${r.foco ? dicaFoco(r.foco, filtro) : 'Todas as metas cumpridas na média recente.'}</p></section>`;
// Barra: a marca clara e a meta; passou dela, fica vermelha.
function painelMetas(r, metas, todas) {
  return `<section class="painel metas"><div class="painel-cab"><h2>Metas</h2><span class="fraco">últimos ${r.janela} jogos</span></div>${Object.entries(r.metricas).map(([k, m]) => {
    const ok = m.valor <= m.meta, teto = Math.max(m.meta * 1.6, m.valor), x = v => Math.min(100, v / teto * 100);
    const notas = [m.rival != null ? 'rival ' + n1(m.rival) : '', !todas && m.tendencia ? `antes ${n1(m.antes)}: ${TENDENCIA[m.tendencia]}` : ''].filter(Boolean).join(' · ');
    return `<div class="meta-linha"><span>${METRICA[k]}</span><b class="num">${n1(m.valor)}</b><div class="trilho"><i class="${ok ? 'ok' : 'passou'}" style="width:${x(m.valor)}%"></i><u style="left:${x(m.meta)}%"></u></div><small><span class="${ok ? 'bom' : 'ruim'}">${ok ? '✓ na meta' : 'acima da meta'}</span> · até ${m.meta}${notas ? ' · ' + notas : ''}</small></div>`;
  }).join('')}<p class="nota">${r.metaMortes} de ${r.janela} com até ${metas.mortes} mortes.${r.jogos < 10 ? ' Ainda é pouca partida para tirar conclusão.' : ''}</p></section>`;
}
function painelCampeoes(l) {
  const g = Object.values(Object.groupBy(l, j => j.eu.c)).sort((a, b) => b.length - a.length || b[0].data - a[0].data).slice(0, 6);
  return `<section class="painel campeoes"><div class="painel-cab"><h2>Campeões</h2><span class="fraco">vitórias · AMA</span></div>${g.map(x => { const v = x.filter(j => j.venceu).length, s = c => somaDe(x, j => j.eu[c]);
    return `<div class="linha">${cara(x[0].eu.c)}<span><b>${nome(x[0].eu.c)}</b><small>${x.length} ${x.length === 1 ? 'jogo' : 'jogos'} · ${v}V ${x.length - v}D</small></span><span class="num"><b>${Math.round(v / x.length * 100)}%</b><small>${kda(s('k'), s('d'), s('a'))}</small></span></div>`; }).join('')}</section>`;
}
function painelRotas() {
  const t = dia.jogos.length;
  return `<section class="painel rotas"><div class="painel-cab"><h2>Rotas jogadas</h2><span class="fraco">${t} ${t === 1 ? 'jogo' : 'jogos'}</span></div>${P.map(p => { const n = dia.jogos.filter(j => j.pos === p).length / t; return `<div class="rota-linha"><span>${RO[p]}</span><div class="trilho"><i style="width:${n * 100}%"></i></div><b class="num">${Math.round(n * 100)}%</b></div>`; }).join('')}</section>`;
}
function painelRecentes(l, metas) {
  const x = l.slice(0, RECENTES), n = x.length, v = x.filter(j => j.venceu).length, m = c => somaDe(x, j => j.eu[c]) / n, kp = x.filter(j => j.eu.kp != null), taxa = Math.round(v / n * 100);
  return `<section class="painel recentes"><div class="painel-cab"><h2>Partidas recentes</h2><span class="fraco">${n} ${n === 1 ? 'jogo' : 'jogos'} · ${v}V ${n - v}D</span></div><div class="recentes-corpo">
    <div class="rosca" role="img" aria-label="${taxa}% de vitórias" style="--v:${v / n * 100}%"><b class="num">${taxa}%</b></div>
    <div class="media num"><span>${n1(m('k'))} / <span class="ruim">${n1(m('d'))}</span> / ${n1(m('a'))}</span><b>${kda(m('k'), m('d'), m('a'))}</b><span class="fraco">AMA${kp.length ? ` · ${Math.round(somaDe(kp, j => j.eu.kp) / kp.length * 100)}% dos abates` : ''}</span></div>
    <div class="recentes-graf"><div class="legenda"><b>Mortes</b><span><i style="background:var(--cedo)"></i>antes dos 14 min</span><span><i style="background:var(--tarde)"></i>depois</span><span>linha: meta ${metas.mortes}</span></div><div class="rola">${grafico(x.toReversed(), metas.mortes)}</div></div></div></section>`;
}
function partida(j, todas) {
  const { eu, conta: c } = j, m = dia.metas[j.pos], min = j.dur / 60, aberta = abertas.has(String(j.id)), res = j.venceu ? 'Vitória' : 'Derrota';
  const chip = (n, k, um, varios) => n ? `<span class="chip ${n > m[k] ? 'ruim' : ''}">${n} ${n === 1 ? um : varios}</span>` : '';
  const par = (l, f) => l?.map(id => id ? f(id) : '<i></i>').join('') ?? '';
  const lado = (l, meu) => { let achei = false; return l.map(id => { const sou = meu && !achei && id === eu.c; achei ||= sou; return `<span class="${sou ? 'eu' : ''}" title="${nome(id)}">${cara(id)}</span>`; }).join(''); };
  return `<article class="partida ${j.venceu ? 'v' : 'd'}"><div class="p-info"><b>${esc(j.filaNome)}</b><span title="${dia2(j.data)}">${haQuanto(j.data)}</span>${todas ? `<span>${RO[j.pos]}</span>` : ''}<hr><strong>${res}</strong><span class="num">${relogio2(j.dur)}</span></div>
    <div class="p-meio"><div class="p-linha"><div class="p-camp"><span class="p-cara">${cara(eu.c)}${eu.nivel ? `<em class="num">${eu.nivel}</em>` : ''}</span>${eu.feiticos ? `<span class="p-par">${par(eu.feiticos, i => B.feiticos[i] ? imgFeitico(i) : '<i></i>')}</span><span class="p-par redondo">${par(eu.runas, i => imgRuna(i) || imgArvore(i))}</span>` : ''}</div>
      <div class="p-kda num"><b>${eu.k} <i>/</i> <span class="ruim">${eu.d}</span> <i>/</i> ${eu.a}</b><span>${kda(eu.k, eu.d, eu.a)} AMA</span></div>
      <div class="p-num num"><span>${eu.kp == null ? '–' : Math.round(eu.kp * 100) + '%'} dos abates</span>${eu.cs != null ? `<span>${eu.cs} de farm (${n1(eu.cs / min)})</span>` : ''}<span>${n1(eu.visao / min)} visão/min</span></div></div>
      <div class="p-linha">${eu.itens ? `<div class="p-itens">${eu.itens.map(i => i ? imgItem(i) : '<i></i>').join('')}</div>` : ''}<div class="chips">${eu.d <= m.mortes ? '<span class="chip bom">✓ na meta</span>' : ''}${chip(c.cedo, 'cedo', 'morte cedo', 'mortes cedo')}${chip(c.isoladas, 'isoladas', 'isolada', 'isoladas')}${chip(c.objetivo, 'objetivo', 'antes de objetivo', 'antes de objetivo')}</div></div></div>
    <div class="p-times">${j.times ? `<div>${lado(j.times[0], true)}</div><div>${lado(j.times[1])}</div>` : j.rival ? `<div><span>${cara(j.rival.c)}</span><small>rival</small></div>` : ''}</div>
    <button type="button" class="p-abrir" data-detalhe="${j.id}" aria-expanded="${aberta}" aria-label="Detalhes da partida com ${nome(eu.c)}"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6l5 5 5-5"/></svg></button>
    ${aberta ? detalhe(j) : ''}</article>`;
}
function detalhe({ eu, rival }) {
  const linha = (t, f) => `<div>${cara(f.c)}<span><b>${t}: ${nome(f.c)}</b><small class="num">${f.k}/${f.d}/${f.a}${f.kp != null ? ` · ${Math.round(f.kp * 100)}% dos abates` : ''} · visão ${f.visao}${f.dano ? ` · ${mil(f.dano)} de dano · ${mil(f.ouro)} de ouro` : ''}</small></span></div>`;
  return `<div class="p-mais"><div class="p-duelo">${linha('Você', eu)}${rival ? linha('Rival', rival) : ''}</div><div><h3>${eu.mortes.length ? 'Suas mortes' : 'Você não morreu nesta partida'}</h3><div class="chips">${eu.mortes.map(x => `<span class="chip"><b class="num">${relogio2(x.s)}</b>${x.isolada ? ' isolada' : ''}${x.isolada && x.objetivo ? ',' : ''}${x.objetivo ? ' antes de objetivo' : ''}</span>`).join('')}</div></div></div>`;
}
function grafico(l, meta) {
  const alto = 84, px = alto / Math.max(10, ...l.map(j => j.eu.d));
  return `<div class="grafico">${l.map(j => { const c = j.conta.cedo, d = j.eu.d - c; return `<div class="jogo" tabindex="0" data-jogo="${j.id}" aria-label="${dia2(j.data)}, ${nome(j.eu.c)}: ${j.eu.d} mortes, ${c} antes dos 14 min"><div class="colunaG"><b>${j.eu.d}</b>${d ? `<i style="height:${d * px - (c ? 2 : 0)}px;background:var(--tarde)"></i>` : ''}${c ? `<i style="height:${c * px}px;background:var(--cedo)"></i>` : ''}</div>${cara(j.eu.c)}</div>`; }).join('')}<span class="meta" style="top:${104 - meta * px}px"></span></div>`;
}
function verDica(e) {
  const g = e.target.closest?.('[data-jogo]'), d = $('dica'); if (!g) { d.hidden = true; return; }
  const j = dia.jogos.find(j => String(j.id) === g.dataset.jogo), min = s => Math.floor(s / 60) + 'min' + String(s % 60).padStart(2, '0'), b = g.getBoundingClientRect();
  if (!j) return;
  d.innerHTML = `<b>${nome(j.eu.c)}, ${j.venceu ? 'vitória' : 'derrota'}</b> <span class="fraco">${dia2(j.data)}</span><br>${j.eu.d} mortes${j.rival ? `, rival ${j.rival.d}` : ''}, meta até ${dia.metas[j.pos].mortes}<br>${j.eu.mortes.map(x => `<span class="fraco">${min(x.s)}${x.isolada ? ' isolada' : ''}${x.objetivo ? ' antes de objetivo' : ''}</span>`).join('<br>')}`; d.hidden = false;
  const w = d.offsetWidth, h = d.offsetHeight;
  d.style.left = (b.right + w + 8 < innerWidth ? b.right + 4 : Math.max(4, b.left - w - 4)) + 'px'; d.style.top = Math.max(4, Math.min(b.top, innerHeight - h - 8)) + 'px';
}
// Item ou feitico que saiu do jogo nao tem mais imagem neste patch: fica o quadrado vazio.
$('picks').addEventListener('error', e => { if (e.target.className === 'arte') e.target.remove(); }, true);
$('diario').addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.replaceWith(document.createElement('i')); }, true);
for (const e of ['mousemove', 'focusin']) $('diario').addEventListener(e, verDica);
for (const e of ['mouseleave', 'focusout']) $('diario').addEventListener(e, () => $('dica').hidden = true);

// ---------- Busca de campeao
let alvo = null; // { lado, pos }, { trio: indice } ou {} para ban
function abrirBusca(a) { alvo = a; $('busca').value = ''; verGrade(); $('dlg').showModal(); $('busca').focus(); }
const norm = s => s.normalize('NFD').replace(/[^\w]/g, '').toLowerCase();
// Todos os campeoes, de A a Z; quem nao pode ser escolhido aparece apagado, com o motivo.
function verGrade() {
  const q = norm($('busca').value), doTrio = alvo.trio != null, daRota = new Set(B.porPosicao?.[rota] ?? []), tem = o => new Set(Object.values(o)), ali = tem(S.ali), ini = tem(S.ini);
  const nao = c => doTrio ? (trio.includes(c.id) ? 'já é dos seus 3' : daRota.has(c.id) ? '' : 'sem dados na rota') : S.bans.includes(c.id) ? 'banido' : ali.has(c.id) ? 'no seu time' : ini.has(c.id) ? 'no time inimigo' : '';
  const come = c => norm(c.nome).startsWith(q) || norm(c.en).startsWith(q);
  const l = Object.values(B.champs).filter(c => !q || norm(c.nome).includes(q) || norm(c.en).includes(q)).sort((a, b) => (q ? come(b) - come(a) : 0) || a.nome.localeCompare(b.nome, 'pt-BR')), pri = q && l.find(c => !nao(c));
  $('grade').innerHTML = (alvo.pos && S[alvo.lado][alvo.pos] ? '<button type="button" data-escolha="0"><span class="vazio">×</span>Tirar</button>' : '')
    + l.map(c => { const m = nao(c); return `<button type="button" class="${c === pri ? 'pr' : ''}" data-escolha="${c.id}" ${m ? 'disabled' : ''}>${cara(c.id)}${esc(c.nome)}${m ? `<small>${m}</small>` : ''}</button>`; }).join('') || '<p class="fraco">Nenhum campeão com esse nome.</p>';
}
function escolher(id) {
  if (alvo.trio != null) { trio = trio.with(alvo.trio, id); focoManual = false; guardarTrio(); }
  else if (!alvo.pos) { if (id) S.bans.push(id); }
  else if (id) S[alvo.lado][alvo.pos] = id; else delete S[alvo.lado][alvo.pos];
  $('dlg').close(); mudou();
}
$('busca').oninput = verGrade;
$('busca').onkeydown = e => { if (e.key === 'Enter') { const b = [...$('grade').querySelectorAll('[data-escolha]')].find(b => b.dataset.escolha !== '0' && !b.disabled); if (b) escolher(+b.dataset.escolha); } };
const guardarTrio = () => { if (prefs) prefs.rotas[rota] = { trio, usar }; return api('preferencias', { rota, trio, usar }).catch(() => { }); };

// ---------- Ajustes
async function abrirAjustes() {
  $('ajusteErro').hidden = true; verFlash();
  $('dadosDetalhe').innerHTML = st?.patch ? `Patch ${esc(patchCurto(st.patch))} · versão ${esc(st.app)}${P.filter(p => st.rotas[p]).map(p => `<br>${RO[p]}: patch ${esc(st.rotas[p].versao ?? '?')}, ${quando(st.rotas[p].em)}`).join('')}` : 'Ainda baixando.';
  $('ajustes').showModal();
  $('inicio').disabled = $('abrirNaPartida').disabled = true;
  try { $('inicio').checked = (await api('inicio')).ligado; $('inicio').disabled = false; } catch { }
  try { const { flash, flashVisto, abrirNaPartida } = await api('preferencias'); Object.assign(prefs, { flash, flashVisto, abrirNaPartida }); $('abrirNaPartida').checked = abrirNaPartida; $('abrirNaPartida').disabled = false; verFlash(); } catch { }
}
function erroAjuste(txt) { $('ajusteErro').textContent = txt; $('ajusteErro').hidden = !txt; }
async function mudarCaixa(c, enviar) {
  c.disabled = true; erroAjuste('');
  try { await enviar(c.checked); } catch (x) { c.checked = !c.checked; erroAjuste(x.message); }
  c.disabled = false;
}
$('inicio').onchange = e => mudarCaixa(e.target, async v => { e.target.checked = (await api('inicio', { ligar: v })).ligado; });
$('abrirNaPartida').onchange = e => mudarCaixa(e.target, v => api('preferencias', { abrirNaPartida: v }));
function verFlash() {
  const f = prefs?.flash ?? '', v = prefs?.flashVisto;
  por($('flash'), [['', 'Automático'], ['D', 'D'], ['F', 'F']].map(([k, t]) => `<button type="button" data-flash="${k}" aria-pressed="${k === f}" ${prefs ? '' : 'disabled'}>${t}</button>`).join(''));
  $('flashNota').textContent = f ? 'Se você já estiver com Flash na seleção, ele fica na tecla em que está.' : v ? `Automático usa a última tecla vista na seleção: ${v}.` : 'Automático usa a última tecla vista na seleção. Ainda não vi nenhuma.';
}
async function mudarFlash(f) {
  erroAjuste('');
  try { await api('preferencias', { flash: f || null }); prefs.flash = f || null; verFlash(); pulsar(); } catch (x) { erroAjuste(x.message); }
}
async function encerrar() {
  if (!confirm('Encerrar o goofy ahh lul? O diário não registra partidas com ele fechado, mas recupera as últimas 20 quando você abrir de novo.')) return;
  await api('encerrar', {}).catch(() => { }); window.close(); $('ajustes').close();
}

// ---------- Cliques e teclado
function mostrarFiltros(abre) { $('filtros').hidden = !abre; $('abrirFiltros').setAttribute('aria-expanded', abre); }
function mudarAba(a) { aba = a; if (a === 'diario') { verDiario(); lerDiario(); } desenhar(); }
document.addEventListener('click', e => {
  if (!e.target.closest('.filtros')) mostrarFiltros(false);
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset, tem = k => k in d;
  if (b.id === 'abrirFiltros') return mostrarFiltros($('filtros').hidden);
  if (b.id === 'abrirAjustes') return abrirAjustes();
  if (b.id === 'encerrar') return encerrar();
  if (tem('flash')) return mudarFlash(d.flash);
  if (tem('aceitar')) return aceitarPartida();
  if (tem('fechar')) return b.closest('dialog').close();
  if (tem('tela')) { if (!B) return; if (d.tela === 'partida' && aba === 'partida' && modo) return sairDaSelecao(); return mudarAba(d.tela); }
  // Espera
  if (tem('principal')) return escolherPrincipal(d.principal);
  if (tem('abrir')) return abrirSelecao(d.abrir);
  if (tem('voltar')) return sairDaSelecao();
  // Selecao
  if (tem('rota')) {
    if (d.rota === rota) return;
    usarRota(d.rota);
    if (vivo) { forcada = true; chave = ''; desenhar(); return pulsar(); }
    mao.rota = rota; return mudou();
  }
  if (tem('trio')) return abrirBusca({ trio: +d.trio });
  if (tem('lado')) return abrirBusca({ lado: d.lado, pos: d.pos });
  if (tem('rival')) { corrigido = S.ini[d.rival]; fixar(); return mudou(); }
  if (tem('maisBan')) return abrirBusca({});
  if (tem('ban')) { S.bans = S.bans.filter(x => x !== +d.ban); return mudou(); }
  if (tem('limpar')) { S = mao.S = vazia(); focoManual = false; foco = null; return mudou(); }
  if (tem('pick')) { foco = +d.pick; focoManual = true; desenhar(); if ($('colunas').getBoundingClientRect().top < 0) $('colunas').scrollIntoView(); return carregarPlano(); }
  if (tem('opcoes')) return voltarAsOpcoes();
  if (tem('maisPicks')) { maisPicks = !maisPicks; return verPicks(); }
  if (tem('maisAlertas')) { maisAlertas = !maisAlertas; return verAlertas(); }
  if (tem('outras')) { verOutras = !verOutras; return verPicks(); }
  if (tem('escolha')) return escolher(+d.escolha);
  // Plano
  if (tem('abaPlano')) { abaPlano = d.abaPlano; return verPlano(); }
  if (tem('op')) { op = +d.op; trocas = {}; return verPlano(); }
  if (tem('troca')) { const a = plano.runas[op].ajustes[+d.troca]; if (trocas[a.indice] === a.para) delete trocas[a.indice]; else trocas[a.indice] = a.para; return verPlano(); }
  if (tem('aplicar')) return aplicarRunas();
  if (tem('feitico')) { feitico = { de: plano.id, ids: d.feitico.split(',').map(Number) }; return verPlano(); }
  if (tem('tecla')) { tecla = d.tecla; return verPlano(); }
  if (tem('usarFeiticos')) return usarFeiticos();
  if (tem('conjunto')) return criarConjunto();
  if (tem('denovo')) return carregarPlano();
  // Diario
  if (tem('filtro')) { filtro = d.filtro; mostrando = PAGINA; return verDiario(); }
  if (tem('maispartidas')) { mostrando += PAGINA; return verDiario(); }
  if (tem('detalhe')) { abertas.has(d.detalhe) ? abertas.delete(d.detalhe) : abertas.add(d.detalhe); return verDiario(); }
  if (tem('coletar')) return lerDiario(true);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('filtros').hidden) { mostrarFiltros(false); $('abrirFiltros').focus(); } });
// "toggle" nao sobe pela pagina: escuta na descida. Guarda o que estava aberto para o proximo desenho.
document.addEventListener('toggle', e => { const g = e.target.dataset?.guarda; if (g) e.target.open ? abertos.add(g) : abertos.delete(g); }, true);
$('usarTrio').onchange = () => { usar = $('usarTrio').checked; focoManual = false; guardarTrio(); mudou(); };
$('soMeus').onchange = $('maestria').onchange = () => mudou();

// ---------- Conversa com o servidor
// Fase do cliente, a cada 1,5 s. "rota" vai sempre: sem ela o servidor acha que a pagina e antiga e abre outra janela.
let relogio;
async function pulsar() {
  clearTimeout(relogio);
  let s = null;
  try { s = await api(`estado?t=${TELA}&v=${document.visibilityState === 'visible' ? 1 : 0}&rota=${rota}&f=${forcada ? 1 : 0}`); if (falhas >= 2) verStatus(); falhas = 0; }
  catch (e) { if (e.rede) falhas++; }
  clearTimeout(relogio); relogio = setTimeout(pulsar, 1500);
  if (s) receber(s); else desenhar();
}
function receber(s) {
  if (s.fechar && document.visibilityState !== 'visible') window.close();
  const antes = es?.fase; es = s;
  // Um dialogo aberto cobriria o botao de aceitar.
  if (s.fase === 'ReadyCheck' && antes !== s.fase) { aceite = null; document.querySelectorAll('dialog[open]').forEach(d => d.close()); }
  const agora = s.fase === 'ChampSelect' && !!B && !!s.aliados && !Array.isArray(s.aliados);
  // Uma leitura ruim no meio da selecao nao derruba a tela: sai so na segunda seguida.
  if (vivo && !agora && ++saindo < 2) return;
  if (agora) saindo = 0;
  if (!agora) {
    if (vivo) { vivo = false; forcada = false; modo = null; if (temCampeao(S)) ultimaSel = { S, rota, travado }; lerDiario(); }
    else if (antes !== s.fase) lerDiario();
    return desenhar();
  }
  if (!vivo) { modo = null; aba = 'partida'; chave = ''; abaPlano = 'runas'; aplicado = trocado = null; usarRota(s.rota); if ($('dlg').open) $('dlg').close(); }
  else if (s.rota !== rota) { usarRota(s.rota); chave = ''; }
  vivo = true; travado = s.travado;
  const k = JSON.stringify([s.aliados, s.inimigos, s.bans, s.banindo]);
  if (k === chave) return desenhar();
  chave = k; banindo = s.banindo;
  S = { ali: s.aliados, ini: s.inimigos, bans: s.bans, bansNossos: s.bansNossos, bansDeles: s.bansDeles };
  fixar(); mudou();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pulsar(); });

// Download, patch e versao do programa.
let relogioS, vezS = 0, versao = null, carregado = null; const vistoEm = {};
async function verStatus() {
  clearTimeout(relogioS); const vez = ++vezS; let t = 60000;
  try {
    const s = await api('status');
    if (versao && s.app !== versao) return location.reload();
    versao = s.app; st = s;
    if (s.progresso || !s.pronto || !s.rotas[principal()]) t = 1000;
    if (s.pronto && carregado !== s.patch + B?.lang) {
      const b = await api('base'); R = {};
      for (const a of b.runas) { R[a.id] = a; for (const l of a.slots) for (const r of l.runes) R[r.id] = r; }
      if (!prefs) await lerPreferencias();
      B = b; carregado = s.patch + b.lang; pulsar(); lerDiario(); mudou();
    }
    const novo = s.rotas[rota]?.em; // dados novos da rota na tela: refaz a analise
    if (novo && novo !== vistoEm[rota]) { const antes = vistoEm[rota]; vistoEm[rota] = novo; if (antes) mudou(); }
    desenhar();
  } catch { t = 3000; }
  if (vez === vezS) relogioS = setTimeout(verStatus, t);
}
async function lerPreferencias() {
  // A primeira versao guardava o trio de suporte no navegador.
  let g; try { g = JSON.parse(localStorage.getItem('trio')); if (g?.ids) await api('preferencias', { rota: 'support', trio: g.ids, usar: g.usar }); localStorage.removeItem('trio'); } catch { }
  prefs = await api('preferencias'); filtro = prefs.principal; usarRota(prefs.principal);
}
setInterval(() => { if (document.visibilityState === 'visible' && (aba === 'diario' || !$('espera').hidden)) lerDiario(); }, 15000);
verStatus(); pulsar();
