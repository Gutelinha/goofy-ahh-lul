// API local do cliente do LoL. So le o necessario. Escreve quatro coisas, cada uma so quando a pessoa clica:
// a pagina de runas, os feiticos dela na selecao, o conjunto de itens (conjunto.mjs) e o aceite da partida encontrada.
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';

// O instalador da Riot anota onde o LoL foi instalado; os caminhos comuns ficam de reserva.
export function pastaInstalada(yaml) { return /^product_install_full_path:\s*"?([^"\r\n]+)"?/m.exec(yaml)?.[1].trim() ?? null; }
function pastas() {
  let achada = null;
  try { achada = pastaInstalada(fs.readFileSync(path.join(process.env.ProgramData ?? 'C:/ProgramData', 'Riot Games/Metadata/league_of_legends.live/league_of_legends.live.product_settings.yaml'), 'utf8')); } catch { }
  return [process.env.LOL_DIR, achada, 'C:/Riot Games/League of Legends', 'D:/Riot Games/League of Legends'].filter(Boolean);
}
export const PREFIXO = 'Dicas: ';
const NOSSAS = [PREFIXO, 'Suporte: ']; // o segundo e das versoes antigas

export function pedir(rota, metodo = 'GET', corpo, espera = 4000) {
  let lock;
  for (const p of pastas()) { try { lock = fs.readFileSync(path.join(p, 'lockfile'), 'utf8').split(':'); break; } catch { } }
  if (!lock) return Promise.reject(new Error('cliente do LoL fechado'));
  const dados = corpo === undefined ? null : JSON.stringify(corpo);
  return new Promise((ok, falha) => {
    const r = https.request({
      host: '127.0.0.1', port: lock[2], path: rota, method: metodo, timeout: espera,
      rejectUnauthorized: false, // certificado proprio do cliente, so em 127.0.0.1
      headers: {
        Authorization: 'Basic ' + Buffer.from('riot:' + lock[3]).toString('base64'),
        ...(dados ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(dados) } : {}),
      },
    }, res => {
      let b = ''; res.setEncoding('utf8');
      res.on('data', d => b += d);
      res.on('end', () => {
        let j = null; try { j = b ? JSON.parse(b) : null; } catch { }
        res.statusCode < 300 ? ok(j) : falha(Object.assign(new Error(j?.message || 'cliente respondeu ' + res.statusCode), { status: res.statusCode }));
      });
    });
    r.on('timeout', () => r.destroy(new Error('cliente nao respondeu')));
    r.on('error', e => falha(e.code === 'ECONNREFUSED' ? new Error('cliente do LoL fechado') : e));
    r.end(dados ?? undefined);
  });
}

export const EM_JOGO = ['GameStart', 'InProgress', 'Reconnect'];
const POS = { top: 'top', jungle: 'jungle', middle: 'mid', bottom: 'adc', utility: 'support' };

// Reduz a sessao a campeoes e posicoes. Nomes e ids de jogador nunca saem daqui.
export function resumirSessao(s) {
  const acoes = (s.actions ?? []).flat();
  const bans = new Set([...(s.bans?.myTeamBans ?? []), ...(s.bans?.theirTeamBans ?? []),
    ...acoes.filter(a => a.type === 'ban' && a.completed).map(a => a.championId)].filter(id => id > 0));
  // De quem foi cada ban, para a tela separar os dois times; o mesmo campeao pode ser banido pelos dois.
  const doTime = (lista, nosso) => [...new Set([...(lista ?? []), ...acoes.filter(a => a.type === 'ban' && a.completed && a.isAllyAction === nosso).map(a => a.championId)])].filter(id => id > 0);
  const travado = new Set(acoes.filter(a => a.type === 'pick' && a.completed).map(a => a.actorCellId));
  const slot = p => ({ id: p.championId > 0 ? p.championId : (p.championPickIntent > 0 ? p.championPickIntent : 0),
    pos: POS[(p.assignedPosition ?? '').toLowerCase()] ?? null, travado: travado.has(p.cellId), eu: p.cellId === s.localPlayerCellId });
  // So os feiticos do proprio jogador, na ordem das teclas D e F.
  const eu = (s.myTeam ?? []).find(p => p.cellId === s.localPlayerCellId), feiticos = [eu?.spell1Id, eu?.spell2Id].map(i => Number.isInteger(i) && i > 0 && i < 1e6 ? i : 0);
  return { feiticos: feiticos.some(Boolean) ? feiticos : null, aliados: (s.myTeam ?? []).map(slot), inimigos: (s.theirTeam ?? []).map(slot).filter(p => p.id), bans: [...bans], bansNossos: doTime(s.bans?.myTeamBans, true), bansDeles: doTime(s.bans?.theirTeamBans, false), banindo: acoes.some(a => a.type === 'ban' && !a.completed) };
}

export async function estado() {
  try {
    const fase = await pedir('/lol-gameflow/v1/gameflow-phase');
    if (fase === 'ReadyCheck') return { conectado: true, fase, aceite: await aceite().catch(() => null) };
    if (fase !== 'ChampSelect') return { conectado: true, fase };
    return { conectado: true, fase, ...resumirSessao(await pedir('/lol-champ-select/v1/session')) };
  } catch (e) { return { conectado: false, fase: null, motivo: e.message }; }
}

// Resposta a partida encontrada: 'esperando', 'aceita', 'recusada' ou 'acabou'. So a do proprio jogador; quem recusou nao sai daqui.
export async function aceite(req = pedir) {
  const r = await req('/lol-matchmaking/v1/ready-check'), minha = { None: 'esperando', Accepted: 'aceita', Declined: 'recusada' }[r?.playerResponse];
  if (!minha || typeof r.state !== 'string') throw new Error('O cliente respondeu num formato que não conheço. Aceite por lá.');
  return minha === 'esperando' && r.state !== 'InProgress' ? 'acabou' : minha;
}
export async function aceitarPartida(req = pedir) {
  if (await req('/lol-gameflow/v1/gameflow-phase') !== 'ReadyCheck') throw new Error('Esta partida não está mais esperando resposta.');
  const a = await aceite(req);
  if (a === 'recusada') throw new Error('Você já recusou esta partida no cliente.');
  if (a === 'acabou') throw new Error('O tempo para aceitar acabou.');
  if (a === 'esperando') await req('/lol-matchmaking/v1/ready-check/accept', 'POST').catch(e => { throw new Error(`O cliente não aceitou a resposta (${e.message}). Aceite por lá.`); });
  return { aceite: 'aceita' };
}

// Feiticos do proprio jogador, so na selecao. escolher recebe [D, F] de agora e a rota do cliente e devolve o novo [D, F].
export async function usarFeiticos(escolher, req = pedir, espera = 250) {
  if (await req('/lol-gameflow/v1/gameflow-phase') !== 'ChampSelect') throw new Error('Só dá para trocar feitiços na seleção de campeões.');
  const sessao = async () => { const s = await req('/lol-champ-select/v1/session'); if (!Array.isArray(s?.myTeam) || !s.myTeam.some(p => p.cellId === s.localPlayerCellId)) throw new Error('O cliente respondeu num formato que não conheço. Troque por lá.'); return resumirSessao(s); };
  const s = await sessao(), [d, f] = escolher(s.feiticos, s.aliados.find(a => a.eu).pos), certo = x => x?.[0] === d && x[1] === f;
  if (certo(s.feiticos)) return { feiticos: [d, f], ja: true };
  await req('/lol-champ-select/v1/session/my-selection', 'PATCH', { spell1Id: d, spell2Id: f }).catch(e => { throw new Error(`O cliente não aceitou os feitiços (${e.message}).`); });
  // O cliente pode levar um instante para mostrar a troca.
  for (let i = 0; i < 4; i++) { if (certo((await sessao()).feiticos)) return { feiticos: [d, f] }; await new Promise(ok => setTimeout(ok, espera)); }
  throw new Error('Pedi a troca, mas o cliente não confirmou. Confira os feitiços por lá.');
}

export const idioma = async () => (await pedir('/riotclient/region-locale')).locale;

export async function perfil() {
  const [m, c] = await Promise.all([pedir('/lol-champion-mastery/v1/local-player/champion-mastery'), pedir('/lol-champions/v1/owned-champions-minimal')]);
  return { maestria: Object.fromEntries(m.map(x => [x.championId, x.championPoints])),
    disponiveis: c.filter(x => x.ownership?.owned || x.freeToPlay).map(x => x.id) };
}

// Troca so a pagina criada por esta ferramenta; as paginas do jogador nao sao tocadas.
export async function aplicarRunas({ nome, principal, secundaria, perks }, req = pedir) {
  const minhas = (await req('/lol-perks/v1/pages')).filter(p => p.isDeletable && NOSSAS.some(n => p.name?.startsWith(n)));
  const corpo = { name: PREFIXO + nome, primaryStyleId: principal, subStyleId: secundaria, selectedPerkIds: perks, current: true };
  if (minhas.length) {
    await req('/lol-perks/v1/pages/' + minhas[0].id, 'PUT', { ...minhas[0], ...corpo });
    await req('/lol-perks/v1/currentpage', 'PUT', minhas[0].id);
    return { acao: 'atualizada' };
  }
  const inv = await req('/lol-perks/v1/inventory');
  if (!inv.canAddCustomPage) throw new Error('Sem espaço para mais uma página de runas. Apague uma no cliente e tente de novo.');
  await req('/lol-perks/v1/pages', 'POST', corpo);
  return { acao: 'criada' };
}
