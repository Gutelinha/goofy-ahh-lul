# goofy ahh lul

Ajuda a escolher campeão, runas e itens no League of Legends pela comp dos dois times, em todas as rotas.

- Mostra pontos de alerta: o que cada inimigo vai fazer e o que usar contra ele (Exhaust, Cleanse, itens).
- Compara a sua dupla com a deles na rota de baixo (e rota + selva nas outras): como eles jogam e o que fazer.
- Preenche a tela sozinho na seleção de campeões, pela rota que o cliente informa.
- Aplica as runas no cliente com um clique, sem mexer nas suas páginas.
- Guarda um diário de mortes por partida, só no seu PC.

## Baixar

**[Baixar para Windows](https://github.com/Gutelinha/goofy-ahh-lul/releases/latest/download/goofy-ahh-lul.zip)** (não precisa instalar nada)

1. Clique com o botão direito no .zip e escolha "Extrair tudo".
2. Dê dois cliques em `Abrir goofy ahh lul.cmd`. O Windows pode avisar que o arquivo veio da internet.
3. Na primeira vez, espere cerca de 1 minuto enquanto ele baixa as estatísticas.

## Rodar pelo código

No Windows, com o [Node.js](https://nodejs.org) 24, dê dois cliques em `Abrir goofy ahh lul.cmd`. Não há dependências para instalar.

- Testes: `npm test`
- Zip para quem não tem Node: `node empacotar.mjs` (gera `goofy-ahh-lul.zip` em Downloads)
- Uso e limites: [LEIA-ME.txt](LEIA-ME.txt)

As pastas `dados/` (diário e preferências) e `cache/` ficam fora do repositório.

Estatísticas: OP.GG, Riot Data Dragon e CommunityDragon. Este projeto não é endossado pela Riot Games.
