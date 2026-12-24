# goofy ahh lul

Ajuda a escolher campeão, runas e itens no League of Legends pela comp dos dois times, em todas as rotas.

- Mostra pontos de alerta: o que cada inimigo vai fazer e o que usar contra ele (Exhaust, Cleanse, itens).
- Compara a sua dupla com a deles na rota de baixo (e rota + selva nas outras) e resume em uma conclusão: quem começa melhor, quem cresce mais e o que fazer.
- Diz como jogar com o seu campeão contra aquela dupla em três momentos: níveis 1 a 3, nível 6 e depois da primeira volta.
- Sugere botas por situação e planos para ler antes do jogo ("se o Zed sair na frente, ...").
- Preenche a tela sozinho na seleção de campeões, pela rota que o cliente informa. Fora dela, mostra uma tela de espera simples.
- Aplica as runas no cliente com um clique, sem mexer nas suas páginas.
- Com um clique, também troca os seus feitiços pelos recomendados (o Flash fica na tecla que você usa), cria na loja do jogo um conjunto de itens para aquela comp e aceita a partida encontrada. Nada disso acontece sozinho.
- Guarda um diário das suas partidas (placar, itens, metas de mortes e campeões), só no seu PC.

## Baixar

**[Baixar o instalador para Windows](https://github.com/Gutelinha/goofy-ahh-lul/releases/latest/download/goofy-ahh-lul-setup.exe)**

1. Abra o arquivo e clique em "Instalar". Não pede administrador. Ele ainda não tem assinatura digital, então o Windows pode avisar que não conhece o editor. Com o Controle Inteligente de Aplicativos ligado, pode ser bloqueado.
2. Abra pelo menu Iniciar. Na primeira vez, espere cerca de 1 minuto enquanto ele baixa as estatísticas.

Para atualizar, abra o instalador novo. Para remover, use "Aplicativos instalados" do Windows; o diário só é apagado se você marcar.

Prefere não instalar? Baixe o [.zip](https://github.com/Gutelinha/goofy-ahh-lul/releases/latest/download/goofy-ahh-lul.zip), escolha "Extrair tudo" e abra `goofy ahh lul.exe`.

## Rodar pelo código

No Windows, com o [Node.js](https://nodejs.org) 24, dê dois cliques em `Abrir goofy ahh lul.cmd`. Não há dependências para instalar.

- Testes: `npm test`
- Formatar o código: `npm run formatar` (as regras estão em `.prettierrc.json`)
- Programa com ícone: `npm run exe` (usa o compilador C# do Windows; o código está em `lancador/`)
- Logo: `node lancador/logo.mjs`
- Instalador e .zip para quem não tem Node: `node empacotar.mjs` (gera `goofy-ahh-lul-setup.exe` e `goofy-ahh-lul.zip` em Downloads)
- Textos por campeão: `lib/jeito.mjs` (como jogar), `lib/ameacas.mjs` (alertas). São escritos à mão: revise quando um campeão mudar muito.
- Uso e limites: [LEIA-ME.txt](LEIA-ME.txt)

As pastas `dados/` (diário e preferências) e `cache/` ficam fora do repositório.

Estatísticas: OP.GG, Riot Data Dragon e CommunityDragon. Este projeto não é endossado pela Riot Games.
