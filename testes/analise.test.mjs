import assert from 'node:assert/strict';
import test from 'node:test';
import { opcoesDeBotas } from '../lib/botas.mjs';
import { deduzirPosicoes, lerComp } from '../lib/composicao.mjs';
import { encolher, juntarListas } from '../lib/estatistica.mjs';
import { itensDaPartida, itensUsados } from '../lib/itens.mjs';
import { deveAbrir } from '../lib/janela.mjs';
import { aplicarRunas, pastaInstalada, PREFIXO, resumirSessao } from '../lib/lcu.mjs';
import { lerCompacto, nomeNoOpgg } from '../lib/opgg.mjs';
import { bansDoTrio, recomendarPicks } from '../lib/picks.mjs';
import { migrar, sugerirTrio, trioValido } from '../lib/preferencias.mjs';
import { PARCEIRO, POSICOES } from '../lib/rotas.mjs';
import { perksValidos, recomendarRunas } from '../lib/runas.mjs';

const campeao = (id, chave, extras = {}) => ({
  id,
  chave,
  nome: chave,
  tags: [],
  dano: 'kPhysical',
  poder: 1,
  resistencia: 1,
  controle: 1,
  mobilidade: 1,
  ...extras,
});
const arvore = (id, primeiraRuna) => ({
  id,
  slots: [0, 1, 2, 3].map(linha => ({
    runes: [1, 2, 3].map(coluna => ({ id: primeiraRuna + linha * 10 + coluna })),
  })),
});

test('formato compacto do OP.GG', () => {
  const lido = lerCompacto(
    'class R: data\nclass D: l,n\nclass S: nome,v\n\nR(D([S("Vel\'Koz (a, b)",0.5),S("K\\"x",-1)],None))',
  );
  assert.deepEqual(lido, {
    data: {
      l: [
        { nome: "Vel'Koz (a, b)", v: 0.5 },
        { nome: 'K"x', v: -1 },
      ],
      n: null,
    },
  });
  assert.throws(() => lerCompacto('class R: a\n\nR([1,2'));
  assert.equal(nomeNoOpgg('Nunu & Willump'), 'NUNU_WILLUMP');
});
test('amostra pequena não vence amostra grande', () =>
  assert.ok(encolher(12, 20, 0.5, 300) < encolher(2650, 5000, 0.5, 300)));
test('posições dos inimigos', () => {
  const porPosicao = {
    top: { 1: { role_rate: 0.9 } },
    jungle: { 2: { role_rate: 1 } },
    mid: { 3: { role_rate: 0.6 } },
    adc: { 4: { role_rate: 1 } },
    support: { 3: { role_rate: 0.4 }, 5: { role_rate: 1 } },
  };
  assert.deepEqual(deduzirPosicoes([5, 3, 1, 4, 2], porPosicao), {
    top: 1,
    jungle: 2,
    mid: 3,
    adc: 4,
    support: 5,
  });
  assert.deepEqual(deduzirPosicoes([5], porPosicao), { support: 5 });
  assert.equal(deduzirPosicoes([3, 5], porPosicao, { support: 3 }).support, 3);
});
test('picks: confronto muda a ordem; ban, pick e posse filtram', () => {
  const champs = {
    1: campeao(1, 'Leona'),
    2: campeao(2, 'Lulu'),
    3: campeao(3, 'Morgana'),
    4: campeao(4, 'Jinx'),
  };
  const registro = { win: 5000, play: 10000, pick_rate: 0.1 };
  const dados = {
    champs,
    posicoes: { support: { 1: registro, 2: registro, 3: registro }, adc: {} },
    sinergia: {},
    matriz: { 1: { 3: { play: 3000, win: 1350 } }, 2: { 3: { play: 3000, win: 1650 } } },
  };
  const picks = recomendarPicks(dados, { aliados: {}, inimigos: { support: 3 } }, null);
  assert.deepEqual(
    picks.map(pick => pick.id),
    [2, 1],
  );
  assert.deepEqual(
    recomendarPicks(dados, { aliados: {}, inimigos: { support: 3 }, bans: [2] }, null).map(pick => pick.id),
    [1],
  );
  assert.deepEqual(
    recomendarPicks(
      dados,
      { aliados: {}, inimigos: {} },
      { disponiveis: [2], maestria: {} },
      { soMeus: true },
    ).map(pick => pick.id),
    [2],
  );
});
test('runas: amostra minúscula não passa a página consolidada', () => {
  const pagina = (runa, play, win) => ({
    primary_page_id: 1,
    secondary_page_id: 2,
    primary_rune_ids: [runa],
    secondary_rune_ids: [5, 6],
    stat_mod_ids: [7],
    play,
    win,
  });
  const recomendadas = recomendarRunas(
    [pagina(1, 857, 443), pagina(2, 7389, 3800)],
    [pagina(1, 42, 21), pagina(2, 567, 286)],
    0.51,
  );
  assert.equal(recomendadas[0].perks[0], 2);
  assert.equal(recomendadas.length, 2);
});
test('itens: soma confrontos e aceita a linha geral maior', () => {
  const compra = (ids, play) => ({ ids, ids_names: ids, play });
  assert.deepEqual(
    juntarListas([[compra([1, 2], 2)], [compra([1, 2], 3), compra([3], 4)]], [compra([3], 900)], 2).map(
      linha => linha.play,
    ),
    [900, 5],
  );
});
test('runas: valida estrutura', () => {
  const arvores = [arvore(8000, 100), arvore(8400, 200)];
  const validos = [101, 111, 121, 131, 211, 221, 5008, 5008, 5011];
  const valida = (perks, mudancas = {}) =>
    perksValidos({ principal: 8000, secundaria: 8400, perks, ...mudancas }, arvores);
  assert.ok(valida(validos));
  assert.ok(!valida(validos.with(5, 212)));
  assert.ok(!valida(validos.with(4, 201)));
  assert.ok(!valida(validos.with(8, 5008)));
  assert.ok(!valida(validos, { secundaria: 8000 }));
  assert.ok(!valida('x'));
});
test('sessão: não vaza jogador e lê bans, intenção e trava', () => {
  const sessao = resumirSessao({
    localPlayerCellId: 1,
    bans: { myTeamBans: [], theirTeamBans: [] },
    actions: [
      [
        { type: 'ban', completed: true, championId: 9, actorCellId: 0 },
        { type: 'ban', completed: false, championId: 8, actorCellId: 1 },
      ],
      [{ type: 'pick', completed: true, championId: 4, actorCellId: 0 }],
    ],
    myTeam: [
      { cellId: 0, championId: 4, assignedPosition: 'bottom', puuid: 'SEGREDO', gameName: 'Fulano' },
      { cellId: 1, championId: 0, championPickIntent: 1, assignedPosition: 'utility' },
    ],
    theirTeam: [
      { cellId: 5, championId: 0, puuid: 'SEGREDO' },
      { cellId: 6, championId: 3 },
    ],
  });
  assert.deepEqual(sessao.bans, [9]);
  assert.equal(sessao.inimigos.length, 1);
  const soBans = resumirSessao({
    bans: { myTeamBans: [7, 0], theirTeamBans: [7] },
    actions: [
      [
        { type: 'ban', completed: true, championId: 8, isAllyAction: false },
        { type: 'ban', completed: true, championId: 7, isAllyAction: true },
        { type: 'ban', completed: false, championId: 5, isAllyAction: true },
      ],
    ],
  });
  assert.deepEqual([soBans.bans, soBans.bansNossos, soBans.bansDeles], [[7, 8], [7], [7, 8]]);
  assert.deepEqual(sessao.aliados[1], { id: 1, pos: 'support', travado: false, eu: true });
  assert.equal(sessao.aliados[0].travado, true);
  assert.ok(!/SEGREDO|Fulano/.test(JSON.stringify(sessao)));
});
const cliente = (paginas, cabe = true) => {
  const escritas = [];
  return [
    escritas,
    async (rota, metodo = 'GET', corpo) => {
      if (metodo !== 'GET') escritas.push([metodo, rota, corpo]);
      return rota.endsWith('/inventory') ? { canAddCustomPage: cabe } : paginas;
    },
  ];
};
const PAGINA = { nome: 'Leona', principal: 8400, secundaria: 8000, perks: [1] };
test('aplicar runas: nunca toca nas páginas do jogador', async () => {
  const dele = { id: 7, name: 'Minha', isDeletable: true };
  let [escritas, requisitar] = cliente([dele]);
  assert.equal((await aplicarRunas(PAGINA, requisitar)).acao, 'criada');
  assert.deepEqual(
    escritas.map(escrita => escrita.slice(0, 2)),
    [['POST', '/lol-perks/v1/pages']],
  );
  [escritas, requisitar] = cliente([dele, { id: 8, name: PREFIXO + 'Lulu', isDeletable: true }]);
  assert.equal((await aplicarRunas(PAGINA, requisitar)).acao, 'atualizada');
  assert.ok(escritas.every(escrita => !escrita[1].includes('/7')));
  assert.equal(escritas[1][2], 8);
  [escritas, requisitar] = cliente([dele], false);
  await assert.rejects(aplicarRunas(PAGINA, requisitar), /Sem espaço/);
  assert.equal(escritas.length, 0);
});

test('itens da partida: comp inimiga puxa corta-cura, sem ela fica o padrão', () => {
  const catalogo = { 10: [], 11: [], 12: ['cortacura', 'armadura'], 13: ['cortacura'], 14: ['limpa'] };
  const compras = [
    [1, 10, 900],
    [1, 11, 100],
    [2, 11, 500],
    [2, 12, 200],
    [2, 13, 150],
    [2, 14, 150],
    [3, 9, 3],
  ].map(([vez, id, play]) => ({ vez, id, nome: 'i' + id, play, win: play / 2 }));
  const buildContra = inimigos => itensDaPartida(compras, null, lerComp({}, inimigos, champs), catalogo);
  const champs = {
    1: campeao(1, 'Soraka'),
    2: campeao(2, 'Aatrox'),
    3: campeao(3, 'Ashe', { controle: 3 }),
    4: campeao(4, 'Malphite', { controle: 3 }),
    5: campeao(5, 'Lissandra', { controle: 3 }),
  };
  assert.deepEqual(
    buildContra({})
      .map(item => item.id)
      .slice(0, 3),
    [10, 11, 12],
  );
  const contraCura = buildContra({ support: 1, top: 2 });
  assert.equal(contraCura[1].id, 12);
  assert.match(contraCura[1].motivos[0], /Aatrox/);
  assert.ok(contraCura.filter(item => item.motivos.length).length === 1); // um corta-cura basta
  assert.ok(buildContra({ adc: 3, mid: 5 }).find(item => item.id === 14).motivos.length);
  assert.equal(buildContra({ top: 4, mid: 5 }).find(item => item.id === 14)?.motivos.length ?? 0, 0); // arremesso não conta
  assert.ok(!buildContra({}).some(item => item.id === 9));
  assert.deepEqual(itensDaPartida([], null, lerComp({}, {}, {}), {}), []);
});

test('pasta do LoL e trio de cada pessoa', () => {
  assert.equal(
    pastaInstalada('a: 1\r\nproduct_install_full_path: "E:/Jogos/League of Legends"\r\nb: 2'),
    'E:/Jogos/League of Legends',
  );
  assert.equal(pastaInstalada('nada'), null);
  const daRota = {
    1: { play: 9, role_rate: 1 },
    2: { play: 5, role_rate: 1 },
    3: { play: 7, role_rate: 1 },
    4: { play: 99, role_rate: 0.1 },
  };
  assert.deepEqual(sugerirTrio(daRota, { 2: 500, 4: 999 }), { trio: [2, 1, 3], usar: false });
  assert.ok(trioValido({ trio: [1, 2, 3] }, daRota));
  assert.ok(!trioValido({ trio: [1, 1, 3] }, daRota));
  assert.ok(!trioValido({ trio: [1, 2, 77] }, daRota));
  assert.ok(!trioValido(null, daRota));
});

test('bans do trio: pesa os três juntos e a popularidade', () => {
  const registro = pick_rate => ({ win: 5000, play: 10000, pick_rate });
  const confronto = taxa => ({ play: 4000, win: 4000 * taxa });
  const dados = {
    posicoes: {
      support: {
        1: registro(0.05),
        2: registro(0.05),
        3: registro(0.05),
        7: registro(0.1),
        8: registro(0.1),
        9: registro(0.01),
      },
    },
    matriz: {
      1: { 7: confronto(0.46), 8: confronto(0.4), 9: confronto(0.44) },
      2: { 7: confronto(0.46), 8: confronto(0.56), 9: confronto(0.44) },
      3: { 7: confronto(0.46), 8: confronto(0.56), 9: confronto(0.44) },
    },
  };
  assert.deepEqual(
    bansDoTrio(dados, [1, 2, 3], new Set()).map(ban => ban.id),
    [7, 9],
  ); // 8 só atrapalha um e ajuda dois
  assert.deepEqual(
    bansDoTrio(dados, [1, 2, 3], new Set([7])).map(ban => ban.id),
    [9],
  );
});
test('abre sozinho em qualquer rota, só em Summoners Rift', () => {
  const sessaoEm = posicao => ({ localPlayerCellId: 1, myTeam: [{ cellId: 1, assignedPosition: posicao }] });
  assert.ok(deveAbrir(sessaoEm('utility'), 11));
  assert.ok(deveAbrir(sessaoEm(''), 11));
  for (const posicao of ['top', 'jungle', 'middle', 'bottom']) assert.ok(deveAbrir(sessaoEm(posicao), 11));
  assert.ok(!deveAbrir(sessaoEm(''), 12));
  assert.ok(!deveAbrir(null, 11));
});

test('preferências antigas viram as do suporte', () => {
  assert.deepEqual(migrar({ trio: [1, 2, 3], usar: true }), {
    principal: 'support',
    rotas: { support: { trio: [1, 2, 3], usar: true } },
  });
  assert.deepEqual(migrar({ principal: 'mid', rotas: { mid: 1 } }), { principal: 'mid', rotas: { mid: 1 } });
  assert.deepEqual(migrar({ principal: 'xx' }), { principal: null, rotas: {} });
});
test('picks por rota: usa o rival e o parceiro da rota pedida', () => {
  const champs = Object.fromEntries([1, 2, 3, 4].map(id => [id, campeao(id, 'C' + id)]));
  const registro = { win: 5000, play: 10000, pick_rate: 0.1 };
  for (const rota of POSICOES) {
    const parceiro = PARCEIRO[rota];
    const posicoes = Object.fromEntries(POSICOES.map(posicao => [posicao, {}]));
    posicoes[rota] = { 1: registro, 2: registro, 3: registro };
    posicoes[parceiro] = { ...posicoes[parceiro], 4: registro };
    const dados = {
      champs,
      rota,
      posicoes,
      matriz: { 1: { 3: { play: 9000, win: 4050 } }, 2: { 3: { play: 9000, win: 4950 } } },
      sinergia: { 4: { 1: { play: 5000, win: 2500 }, 2: { play: 5000, win: 2700 } } },
    };
    const picks = recomendarPicks(dados, { aliados: { [parceiro]: 4 }, inimigos: { [rota]: 3 } }, null);
    assert.deepEqual(
      picks.map(pick => pick.id),
      [2, 1],
      rota,
    );
    assert.equal(picks[0].partes.find(parte => parte.tipo === 'sinergia').com, 4, rota);
    assert.ok(
      picks[0].partes.some(parte => parte.tipo === 'matchup'),
      rota,
    );
  }
});
test('itens por rota: suporte 4, atirador 6, demais 5; atirador que se limpa', () => {
  const compras = [1, 2, 3, 4, 5, 6].flatMap(vez =>
    [0, 1].map(ordem => ({
      vez,
      id: vez * 10 + ordem,
      nome: 'i',
      play: 900 - ordem * 500,
      win: 450 - ordem * 250,
    })),
  );
  const tamanhoEm = rota => itensDaPartida(compras, null, lerComp({}, {}, {}, rota), {}).length;
  assert.equal(tamanhoEm('support'), 4);
  assert.equal(tamanhoEm('adc'), 6);
  for (const rota of ['top', 'jungle', 'mid']) assert.equal(tamanhoEm(rota), 5, rota);
  const champs = { 3: campeao(3, 'Ashe', { controle: 3 }), 5: campeao(5, 'Lissandra', { controle: 3 }) };
  const comprasDoAtirador = [
    { vez: 1, id: 1, nome: 'a', play: 900, win: 450 },
    { vez: 2, id: 2, nome: 'b', play: 500, win: 250 },
    { vez: 2, id: 3, nome: 'c', play: 250, win: 125 },
  ];
  const build = itensDaPartida(comprasDoAtirador, null, lerComp({}, { adc: 3, mid: 5 }, champs, 'adc'), {
    3: ['limpaSi'],
  });
  assert.ok(build.find(item => item.id === 3)?.motivos.length);
});

test('botas: a desta comp primeiro, outras com uso real e sua condição', () => {
  const bota = (id, play) => ({ ids: [id], ids_names: ['b' + id], play });
  const usadas = [bota(3158, 600), bota(3009, 200), bota(3111, 120), bota(3047, 50), bota(3020, 30)];
  const champs = {
    1: campeao(1, 'Leona', { controle: 3 }),
    2: campeao(2, 'Ashe', { controle: 3 }),
    3: campeao(3, 'Lissandra', { controle: 3 }),
  };
  const opcoes = opcoesDeBotas(usadas, lerComp({}, { support: 1, adc: 2, mid: 3 }, champs));
  assert.deepEqual(
    opcoes.map(opcao => opcao.id),
    [3111, 3158, 3009],
  );
  assert.deepEqual(
    opcoes.map(opcao => opcao.recomendada),
    [true, false, false],
  );
  assert.match(opcoes[0].se, /Leona, Ashe e Lissandra/);
  assert.match(opcoes[0].motivo, /muito controle/);
  assert.ok(opcoes.every(opcao => opcao.se));
  assert.equal(opcoes[1].motivo, null);
  assert.deepEqual(
    opcoesDeBotas(usadas, lerComp({}, {}, {})).map(opcao => opcao.id),
    [3158, 3009, 3111],
  ); // sem comp, vale o uso
  assert.deepEqual(
    opcoesDeBotas([bota(3006, 960), bota(3008, 40)], lerComp({}, {}, {})).map(opcao => opcao.id),
    [3006],
  ); // 4% não é opção
  assert.equal(opcoesDeBotas([bota(9999, 10)], lerComp({}, {}, {}))[0].se, null);
  assert.deepEqual(opcoesDeBotas([], lerComp({}, {}, {})), []);
});
test('itens usados: do 2o item em diante, cada altura pesa igual, com piso de amostra', () => {
  const compra = (vez, id, play) => ({ vez, id, nome: 'i' + id, play, win: 0 });
  assert.deepEqual(
    itensUsados([
      compra(1, 1, 900),
      compra(2, 2, 300),
      compra(3, 2, 100),
      compra(2, 3, 500),
      compra(4, 4, 20),
    ]).map(item => item.id),
    [2, 3],
  );
  assert.deepEqual(itensUsados([]), []);
  // Raro no geral, mas comprado contra este rival: entra.
  const muitos = [compra(2, 2, 9000), compra(2, 7, 50)];
  assert.deepEqual(
    itensUsados(muitos).map(item => item.id),
    [2],
  );
  assert.deepEqual(
    itensUsados(muitos, 'top', [compra(2, 2, 700), compra(2, 7, 60)]).map(item => item.id),
    [2, 7],
  );
});

test('itens da partida: nunca junta dois que o jogo limita a um, e fica o que responde à comp', () => {
  const catalogo = { 3033: ['cortacura'], 3036: [] };
  const champs = { 1: campeao(1, 'Soraka'), 2: campeao(2, 'Aatrox') };
  const compras = [
    [1, 10, 900],
    [2, 3036, 600],
    [2, 3033, 100],
    [2, 11, 300],
  ].map(([vez, id, play]) => ({ vez, id, nome: 'i' + id, play, win: play / 2 }));
  const buildContra = inimigos =>
    itensDaPartida(compras, null, lerComp({}, inimigos, champs), catalogo).map(item => item.id);
  assert.deepEqual(buildContra({}), [10, 3036, 11]);
  assert.ok(buildContra({ support: 1, top: 2 }).includes(3033));
  assert.ok(!buildContra({ support: 1, top: 2 }).includes(3036));
});
