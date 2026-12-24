// As três ações no cliente do LoL (feitiços, conjunto de itens e aceite), contra um cliente falso.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ehNosso, gravar, guardarCopia, MARCA, montar } from '../lib/conjunto.mjs';
import { emIngles } from '../lib/dicas.mjs';
import { vigiarSelecao } from '../lib/janela.mjs';
import { aceitarPartida, lerAceite, resumirSessao, usarFeiticos } from '../lib/lcu.mjs';
import { migrar } from '../lib/preferencias.mjs';
import { arrumar, mesmoPar, teclaDoFlash } from '../lib/teclas.mjs';

const EXAUSTAO = 3;
const FLASH = 4;
const FANTASMA = 6;
const SMITE = 11;
const INCENDIAR = 14;

test('teclas: com Flash na seleção, ele fica onde está e só o outro troca', () => {
  assert.deepEqual(arrumar([FLASH, EXAUSTAO], [FLASH, INCENDIAR], 'F'), [FLASH, EXAUSTAO]); // vale mais que a preferência
  assert.deepEqual(arrumar([FLASH, EXAUSTAO], [INCENDIAR, FLASH], 'D'), [EXAUSTAO, FLASH]);
  assert.deepEqual(arrumar([EXAUSTAO, FLASH], [FLASH, EXAUSTAO]), [FLASH, EXAUSTAO]); // o mesmo par não muda de tecla
});
test('teclas: sem Flash agora, vale a tecla conhecida; sem ela, pergunta', () => {
  assert.deepEqual(arrumar([FLASH, SMITE], [SMITE, FANTASMA], 'F'), [SMITE, FLASH]);
  assert.deepEqual(arrumar([SMITE, FLASH], null, 'D'), [FLASH, SMITE]);
  assert.equal(arrumar([FLASH, SMITE], [SMITE, FANTASMA], null), null);
  assert.equal(arrumar([FLASH, SMITE], null, 'X'), null);
});
test('teclas: par sem Flash mantém o feitiço comum na tecla dele', () => {
  assert.deepEqual(arrumar([FANTASMA, EXAUSTAO], [FLASH, EXAUSTAO], 'D'), [FANTASMA, EXAUSTAO]);
  assert.deepEqual(arrumar([FANTASMA, EXAUSTAO], [EXAUSTAO, FLASH], 'D'), [EXAUSTAO, FANTASMA]);
  assert.equal(arrumar([FANTASMA, EXAUSTAO], [FLASH, SMITE], 'D'), null);
  assert.equal(teclaDoFlash([SMITE, FLASH]), 'F');
  assert.equal(teclaDoFlash([SMITE, FANTASMA]), null);
  assert.equal(teclaDoFlash(null), null);
  assert.equal(mesmoPar([1, 2], [2, 1]), true);
  assert.equal(mesmoPar([1, 2], null), false);
});

test('sessão: só os feitiços do próprio jogador saem', () => {
  const sessao = resumirSessao({
    localPlayerCellId: 1,
    myTeam: [
      { cellId: 0, championId: 1, spell1Id: 7, spell2Id: 12 },
      { cellId: 1, championId: 2, spell1Id: 14, spell2Id: 4 },
    ],
    theirTeam: [{ cellId: 5, championId: 3, spell1Id: 21, spell2Id: 1 }],
    actions: [],
  });
  assert.deepEqual(sessao.feiticos, [14, 4]);
  assert.ok(
    !/spell/i.test(JSON.stringify(sessao)) &&
      !JSON.stringify([sessao.aliados, sessao.inimigos]).includes('21'),
  );
  assert.equal(
    resumirSessao({
      localPlayerCellId: 1,
      myTeam: [{ cellId: 1, spell1Id: 18446744073709551615 }],
      actions: [],
    }).feiticos,
    null,
  );
});

// Cliente falso com fase, feitiços e registro das escritas.
function clienteDeSelecao({
  fase = 'ChampSelect',
  par: feiticosAgora = [INCENDIAR, FLASH],
  pos: posicao = 'utility',
  ignora = false,
  nega = false,
} = {}) {
  const escritas = [];
  const requisitar = async (rota, metodo = 'GET', corpo) => {
    if (metodo !== 'GET') {
      escritas.push([metodo, rota, corpo]);
      if (nega) throw new Error('não');
      if (!ignora) feiticosAgora = [corpo.spell1Id, corpo.spell2Id];
      return null;
    }
    if (rota.endsWith('gameflow-phase')) return fase;
    return {
      localPlayerCellId: 0,
      myTeam: [
        {
          cellId: 0,
          championId: 412,
          assignedPosition: posicao,
          spell1Id: feiticosAgora[0],
          spell2Id: feiticosAgora[1],
        },
      ],
      actions: [],
    };
  };
  return { req: requisitar, escritas };
}
test('feitiços: um PATCH só com as duas teclas, e confere depois', async () => {
  const cliente = clienteDeSelecao();
  const resposta = await usarFeiticos(atual => arrumar([EXAUSTAO, FLASH], atual, null), cliente.req, 0);
  assert.deepEqual(resposta.feiticos, [EXAUSTAO, FLASH]);
  assert.deepEqual(cliente.escritas, [
    ['PATCH', '/lol-champ-select/v1/session/my-selection', { spell1Id: EXAUSTAO, spell2Id: FLASH }],
  ]);
});
test('feitiços: nada é escrito fora da seleção, já aplicado ou recusado pela regra', async () => {
  const fora = clienteDeSelecao({ fase: 'InProgress' });
  const igual = clienteDeSelecao();
  const barrado = clienteDeSelecao({ pos: 'jungle', par: [SMITE, FLASH] });
  await assert.rejects(
    usarFeiticos(() => [1, 2], fora.req, 0),
    /seleção/,
  );
  assert.equal((await usarFeiticos(atual => atual, igual.req, 0)).ja, true);
  await assert.rejects(
    usarFeiticos(
      (atual, rota) => {
        assert.equal(rota, 'jungle');
        throw new Error('Golpear');
      },
      barrado.req,
      0,
    ),
    /Golpear/,
  );
  for (const cliente of [fora, igual, barrado]) assert.equal(cliente.escritas.length, 0);
});
test('feitiços: cliente que nega ou não confirma vira mensagem', async () => {
  await assert.rejects(
    usarFeiticos(() => [EXAUSTAO, FLASH], clienteDeSelecao({ nega: true }).req, 0),
    /não aceitou/,
  );
  await assert.rejects(
    usarFeiticos(() => [EXAUSTAO, FLASH], clienteDeSelecao({ ignora: true }).req, 0),
    /não confirmou/,
  );
});

const CAMPEAO = { id: 412, nome: 'Thresh' };
const PLANO = {
  itensSup: [],
  iniciais: [{ ids: [1056, 2003, 2003] }],
  partida: [
    { id: 10, motivos: [] },
    { id: 11, motivos: ['a cura deles é forte'] },
    { id: 12, motivos: [] },
    { id: 12, motivos: [] },
    { id: 99, motivos: [] },
  ],
  botasOpcoes: [
    { id: 3111, recomendada: true, motivo: 'muito controle' },
    { id: 3047, curto: 'se o dano físico pesar' },
  ],
  cenarios: [
    { se: 'Ahri sair na frente', compra: 11 },
    { se: 'nada', champ: 1 },
  ],
};
test('conjunto: blocos com o porquê, sem repetido e só com itens do mapa', () => {
  const conjunto = montar(PLANO, CAMPEAO, id => id !== 99);
  assert.equal(conjunto.title, 'Dicas: Thresh');
  assert.deepEqual(conjunto.associatedChampions, [412]);
  assert.deepEqual(conjunto.associatedMaps, [11]);
  assert.deepEqual(conjunto.blocks[0].items, [
    { id: '1056', count: 1 },
    { id: '2003', count: 2 },
  ]);
  assert.deepEqual(
    conjunto.blocks.map(bloco => bloco.type),
    [
      'Começo',
      'Ordem de compra, peça por peça',
      'Build completa para esta comp',
      'Contra esta comp: a cura deles é forte',
      'Bota recomendada: muito controle',
      'Outra bota: se o dano físico pesar',
      'Se Ahri sair na frente',
    ],
  );
  for (const bloco of conjunto.blocks) {
    assert.equal(new Set(bloco.items.map(item => item.id)).size, bloco.items.length);
  }
  assert.ok(!JSON.stringify(conjunto).includes('99'));
  assert.throws(
    () => montar({ ...PLANO, iniciais: [], partida: [], botasOpcoes: [], cenarios: [] }, CAMPEAO, () => true),
    /amostra/,
  );
});

test('conjunto: ordem de compra com as peças, build completa e título com o rival', () => {
  const conjunto = montar({ ...PLANO, situacionais: [{ id: 20 }, { id: 99 }] }, CAMPEAO, id => id !== 99, {
    rival: { nome: 'Karthus' },
    receitas: { 10: [1, 2], 3111: [1001, 2], 11: [2, 3] },
  });
  const itensDoBloco = inicio =>
    conjunto.blocks.find(bloco => bloco.type.startsWith(inicio)).items.map(item => Number(item.id));
  assert.equal(conjunto.title, 'Dicas: Thresh contra Karthus');
  assert.deepEqual(itensDoBloco('Ordem de compra'), [1, 2, 10, 1001, 2, 3111, 2, 3, 11]);
  assert.deepEqual(itensDoBloco('Build completa contra Karthus'), [10, 3111, 11, 12]);
  assert.deepEqual(itensDoBloco('Opções para trocar'), [20]);
});

const NOVO = { title: 'Dicas: Thresh', associatedChampions: [412], associatedMaps: [11], blocks: [] };
const MEUS = () => ({
  accountId: 5,
  timestamp: 9,
  campoNovo: { a: [1, null] },
  itemSets: [
    {
      uid: 'a',
      title: 'Meu AP',
      blocks: [{ type: 'x', items: [{ id: '1', count: 1 }] }],
      futuro: { b: true },
    },
    { uid: 'b', title: 'Dicas: Thresh', blocks: [], sortrank: 3 }, // do jogador: título igual, sem a nossa marca
    { title: 'sem uid' },
  ],
});
// falha: (n) => o que fazer no PUT número n: 'nega', 'corrompe', 'cai' (grava e perde a resposta) ou nada.
function clienteDeItens(inicial, { falha = () => null, fase = 'ChampSelect', id = 123456 } = {}) {
  const cliente = { banco: structuredClone(inicial), puts: [], copias: [], ordem: [] };
  cliente.guardar = async original => {
    cliente.copias.push(structuredClone(original));
    cliente.ordem.push('copia');
    return 'copia.json';
  };
  cliente.req = async (rota, metodo = 'GET', corpo) => {
    if (rota.endsWith('gameflow-phase')) return fase;
    if (rota.endsWith('current-summoner')) return { summonerId: id };
    assert.equal(rota, `/lol-item-sets/v1/item-sets/${id}/sets`);
    if (metodo === 'GET') return structuredClone(cliente.banco);
    cliente.puts.push(structuredClone(corpo));
    cliente.ordem.push('put');
    const defeito = falha(cliente.puts.length);
    if (defeito === 'nega') throw new Error('falhou em ' + rota);
    cliente.banco = structuredClone(corpo);
    if (defeito === 'corrompe') cliente.banco.itemSets.shift();
    if (defeito === 'cai') throw new Error('cliente nao respondeu');
    return null;
  };
  return cliente;
}
test('conjunto: acrescenta o nosso e não toca nos do jogador', async () => {
  const cliente = clienteDeItens(MEUS());
  const resposta = await gravar(NOVO, cliente.req, cliente.guardar);
  assert.deepEqual(resposta, { acao: 'criado', titulo: 'Dicas: Thresh' });
  const { itemSets, ...resto } = cliente.banco;
  const { itemSets: antes, ...restoAntes } = MEUS();
  assert.deepEqual(resto, restoAntes);
  assert.deepEqual(itemSets.slice(0, 3), antes);
  assert.equal(itemSets.length, 4);
  assert.ok(ehNosso(itemSets[3]));
  assert.match(itemSets[3].uid, /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/);
  assert.deepEqual(cliente.ordem, ['copia', 'put']);
  assert.deepEqual(cliente.copias[0], MEUS());
});
test('conjunto: o segundo clique troca o nosso no mesmo lugar', async () => {
  const cliente = clienteDeItens(MEUS());
  await gravar(NOVO, cliente.req, cliente.guardar);
  cliente.banco.itemSets.push({ uid: 'z', title: 'Depois' });
  const antes = structuredClone(cliente.banco.itemSets);
  assert.equal(
    (await gravar({ ...NOVO, title: 'Dicas: Lux', associatedChampions: [99] }, cliente.req, cliente.guardar))
      .acao,
    'atualizado',
  );
  assert.equal(cliente.banco.itemSets.length, 5);
  assert.equal(cliente.banco.itemSets[3].title, 'Dicas: Lux');
  assert.equal(cliente.banco.itemSets[3].uid, antes[3].uid);
  assert.deepEqual(
    cliente.banco.itemSets.filter((_, posicao) => posicao !== 3),
    antes.filter((_, posicao) => posicao !== 3),
  );
});
test('conjunto: uid com a nossa marca mas outro título é do jogador', () => {
  assert.equal(ehNosso({ uid: MARCA + 'x', title: 'Renomeei' }), false);
  assert.equal(ehNosso({ uid: 'x', title: 'Dicas: a' }), false);
  assert.equal(ehNosso(null), false);
});
test('conjunto: formato inesperado aborta sem gravar', async () => {
  for (const resposta of [
    null,
    [],
    {},
    { itemSets: null },
    { itemSets: {} },
    { itemSets: ['a'] },
    { itemSets: [null] },
    { itemSets: [{ uid: 'a', n: 2 ** 60 }] },
  ]) {
    const cliente = clienteDeItens(resposta);
    await assert.rejects(gravar(NOVO, cliente.req, cliente.guardar), /Não gravei nada/);
    assert.equal(cliente.puts.length, 0);
    assert.deepEqual(cliente.banco, resposta);
  }
  const semId = clienteDeItens(MEUS(), { id: null });
  await assert.rejects(gravar(NOVO, semId.req, semId.guardar), /Não gravei nada/);
  assert.equal(semId.puts.length, 0);
});
test('conjunto: sem cópia de segurança ou com partida em andamento, não grava', async () => {
  const semCopia = clienteDeItens(MEUS());
  await assert.rejects(
    gravar(NOVO, semCopia.req, async () => {
      throw new Error('disco');
    }),
    /cópia/,
  );
  assert.equal(semCopia.puts.length, 0);
  const emPartida = clienteDeItens(MEUS(), { fase: 'InProgress' });
  await assert.rejects(gravar(NOVO, emPartida.req, emPartida.guardar), /já começou/);
  assert.equal(emPartida.puts.length, 0);
});
test('conjunto: PUT negado deixa tudo igual e não mostra o id do jogador', async () => {
  const cliente = clienteDeItens(MEUS(), { falha: () => 'nega' });
  await assert.rejects(
    gravar(NOVO, cliente.req, cliente.guardar),
    erro => /continuam como estavam/.test(erro.message) && !erro.message.includes('123456'),
  );
  assert.deepEqual(cliente.banco, MEUS());
  assert.equal(cliente.puts.length, 1);
});
test('conjunto: se outro conjunto mudar ou a resposta se perder, o original volta', async () => {
  for (const defeito of ['corrompe', 'cai']) {
    const semVolta = clienteDeItens(MEUS(), { falha: numero => (numero === 1 ? defeito : null) });
    await assert.rejects(gravar(NOVO, semVolta.req, semVolta.guardar), /continuam como estavam/);
    assert.deepEqual(semVolta.banco, MEUS());
    assert.equal(semVolta.puts.length, 2);
  }
  const cliente = clienteDeItens(MEUS(), { falha: () => 'corrompe' });
  await assert.rejects(gravar(NOVO, cliente.req, cliente.guardar), /dados\/conjuntos\/copia\.json/);
});
test('conjunto: ficam as cinco últimas cópias', async () => {
  const pasta = await fs.mkdtemp(path.join(os.tmpdir(), 'conjuntos-'));
  try {
    const nomes = [];
    for (let numero = 0; numero < 7; numero++) {
      nomes.push(await guardarCopia({ itemSets: [numero] }, pasta));
      await new Promise(pronto => setTimeout(pronto, 3));
    }
    assert.deepEqual((await fs.readdir(pasta)).sort(), nomes.slice(-5));
    assert.deepEqual(JSON.parse(await fs.readFile(path.join(pasta, nomes[6]), 'utf8')), { itemSets: [6] });
  } finally {
    await fs.rm(pasta, { recursive: true });
  }
});
test('conjunto: dois cliques seguidos não se atropelam', async () => {
  const cliente = clienteDeItens(MEUS());
  await Promise.all([gravar(NOVO, cliente.req, cliente.guardar), gravar(NOVO, cliente.req, cliente.guardar)]);
  assert.equal(cliente.banco.itemSets.filter(ehNosso).length, 1);
  assert.equal(cliente.banco.itemSets.length, 4);
});

const clienteDeAceite = (convite, fase = 'ReadyCheck') => {
  const cliente = { posts: 0 };
  cliente.req = async (rota, metodo = 'GET') => {
    if (metodo === 'POST') {
      assert.equal(rota, '/lol-matchmaking/v1/ready-check/accept');
      cliente.posts++;
      return null;
    }
    return rota.endsWith('gameflow-phase') ? fase : convite;
  };
  return cliente;
};
test('aceite: aceita uma vez e só quando ainda dá', async () => {
  const cliente = clienteDeAceite({ state: 'InProgress', playerResponse: 'None', declinerIds: [77] });
  assert.equal(await lerAceite(cliente.req), 'esperando');
  assert.equal(cliente.posts, 0); // ler nunca aceita
  assert.deepEqual(await aceitarPartida(cliente.req), { aceite: 'aceita' });
  assert.equal(cliente.posts, 1);
  const jaAceita = clienteDeAceite({ state: 'InProgress', playerResponse: 'Accepted' });
  assert.deepEqual(await aceitarPartida(jaAceita.req), { aceite: 'aceita' });
  assert.equal(jaAceita.posts, 0);
  for (const [convite, fase, mensagem] of [
    [{ state: 'InProgress', playerResponse: 'Declined' }, undefined, /recusou/],
    [{ state: 'StrangerNotReady', playerResponse: 'None' }, undefined, /acabou/],
    [{}, undefined, /formato/],
    [null, undefined, /formato/],
    [{ state: 'InProgress', playerResponse: 'None' }, 'Lobby', /não está mais/],
  ]) {
    const recusado = clienteDeAceite(convite, fase);
    await assert.rejects(aceitarPartida(recusado.req), mensagem);
    assert.equal(recusado.posts, 0);
  }
});

test('janela: abre na partida encontrada e na seleção, uma vez por fase', async () => {
  const rodar = async (fases, { mapa = 11, quer = true, abrir = () => true } = {}) => {
    let passo = 0;
    let aberturas = 0;
    let relogio;
    const escritas = [];
    await new Promise(fim => {
      relogio = vigiarSelecao(
        () => {
          aberturas++;
          return abrir(aberturas);
        },
        async () => quer,
        1,
        async (rota, metodo = 'GET') => {
          if (metodo !== 'GET') escritas.push(rota);
          if (rota.endsWith('gameflow-phase')) {
            if (passo >= fases.length) {
              fim();
              return 'None';
            }
            return fases[passo++];
          }
          return rota.includes('champ-select')
            ? { localPlayerCellId: 0, myTeam: [{ cellId: 0 }] }
            : { map: { id: mapa } };
        },
      );
    });
    clearInterval(relogio);
    assert.equal(escritas.length, 0);
    return aberturas;
  };
  const ENCONTRADA = 'ReadyCheck';
  const SELECAO = 'ChampSelect';
  assert.equal(await rodar(['None', ENCONTRADA, ENCONTRADA, ENCONTRADA]), 1);
  assert.equal(await rodar([ENCONTRADA, ENCONTRADA, SELECAO, SELECAO]), 2); // o servidor decide se a tela já está aberta
  assert.equal(await rodar([ENCONTRADA, 'Matchmaking', ENCONTRADA]), 2); // alguém recusou e achou de novo
  assert.equal(await rodar([ENCONTRADA, ENCONTRADA], { quer: false }), 0);
  assert.equal(await rodar([ENCONTRADA, SELECAO], { quer: false }), 1);
  assert.equal(await rodar([ENCONTRADA, SELECAO], { mapa: 12 }), 0);
  assert.equal(await rodar([SELECAO, SELECAO, SELECAO, SELECAO], { abrir: vez => vez >= 3 }), 3); // false: tenta de novo no próximo passo
});

test('preferências: campos novos só aparecem quando valem', () => {
  assert.deepEqual(
    migrar({ principal: 'mid', rotas: {}, flash: 'D', flashVisto: 'F', abrirNaPartida: false }),
    { principal: 'mid', rotas: {}, flash: 'D', flashVisto: 'F', abrirNaPartida: false },
  );
  assert.deepEqual(migrar({ principal: 'mid', rotas: {}, flash: 'X', abrirNaPartida: true }), {
    principal: 'mid',
    rotas: {},
  });
});
test('dica do OP.GG: reconhece inglês', () => {
  assert.equal(emIngles('Play safe until you hit level 6 and dodge the hook with your E.'), true);
  assert.equal(emIngles('Do not bet pulled by Darius during early levels.'), true);
  assert.equal(emIngles('Jogue recuado até o nível 6 e use o E para fugir do gancho.'), false);
  assert.equal(emIngles(null), false);
});
