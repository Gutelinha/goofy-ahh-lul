// Como cada campeão joga. Texto escrito à mão, conferido com as habilidades do Data Dragon 16.24: revisar quando houver rework.
// ROTA: 'AMEAÇA ABERTURA GUARDA | níveis 1 a 3 | nível 6'. As três primeiras são teclas, ou "-" quando não há.
//   AMEAÇA: com o que ele começa a briga em você. ABERTURA: o que ele gasta e fica exposto. GUARDA: o que você segura para responder à ameaça deles.
// SELVA: 'primeiros ganks | nível 6'. {Q} vira o nome da habilidade com a tecla, então a frase não usa artigo antes dela.
export const ROTA = {
  Aatrox:
    'W W E | acerte a ponta de {Q} e prenda com {W} antes de seguir | ative {R} no começo de uma luta longa, para curar mais',
  Ahri: 'E E E | acerte {Q} na ida e na volta e saia | guarde um avanço de {R} para fugir',
  Akali:
    'E W W | desgaste com {Q} no alcance máximo e recue antes da resposta | use o primeiro {R} para entrar e o segundo para finalizar',
  Akshan:
    'E E E | acerte {Q} na ida e na volta | {R} finaliza quem foge, mas tropas na frente param os tiros',
  Alistar:
    'W W - | entre com {W} seguido de {Q}, ou guarde os dois para afastar quem pular em vocês | {R} tira controle de você: use quando prenderem você no meio deles',
  Ambessa:
    'E W W | avance entre uma habilidade e outra; o segundo {Q} é o que mais machuca | {R} leva você ao alvo mais distante da linha: confira quem está atrás',
  Amumu:
    'Q Q - | acerte {Q} e só gaste a outra carga se o parceiro vier junto | entre com {Q} e use {R} em seguida, com mais de um por perto',
  Anivia:
    'Q Q W | atordoe com {Q} e complete com {E} | {R} limpa a onda de longe e segura quem tentar avançar',
  Annie:
    '- - E | farme com {Q} e troque quando o atordoamento estiver carregado | {R} com o atordoamento carregado decide a luta',
  Aphelios:
    '- - - | troque de longe com o rifle e só brigue de perto com a arma certa na mão | {R} rende mais com eles juntos: avise antes de usar',
  Ashe: '- - - | desgaste com {W} e mantenha distância: você não tem fuga | {R} começa a luta de longe: combine o alvo antes',
  AurelionSol:
    'E E W | use {Q} por trás das tropas e pare quando alguém avançar | {R} atordoa em área: use para parar quem entrar',
  Aurora:
    'E E W | marque com {Q} e puxe de volta para acertar duas vezes | use {R} para alcançar o alvo e atravesse a área de um lado ao outro',
  Azir: '- E E | mantenha os soldados de {W} entre você e o rival e ataque por eles | {R} empurra quem entrar: não gaste só por dano',
  Bard: 'Q Q - | acerte {Q} com parede ou outro alvo atrás para atordoar | {R} congela até aliados: confira quem está na área',
  Blitzcrank:
    'Q Q E | ameace {Q} sem usar: o medo do puxão já afasta eles das tropas | use {R} logo depois de puxar, para o alvo não responder',
  Brand: 'Q Q Q | acerte {W} e espalhe com {E} | {R} rende com dois ou mais inimigos perto',
  Braum:
    'Q E E | acerte {Q} para o parceiro completar o atordoamento com ataques | {R} levanta quem estiver na linha: use para parar a entrada ou começar a luta',
  Caitlyn:
    '- E E | use o seu alcance para bater quando eles forem farmar | {R} finaliza quem foge, mas outro campeão pode entrar na frente',
  Camille: 'E E E | acerte a borda de {W} e saia | {R} tranca um alvo: use quando ele já tiver gasto a fuga',
  Cassiopeia:
    '- W W | acerte {Q} primeiro: {E} só rende no alvo envenenado | {R} atordoa quem estiver de frente: espere ele virar para você',
  Chogath:
    'Q W W | use {Q} onde o rival vai pisar para farmar | {R} dá abate e vida extra: conte o dano antes de usar',
  Corki: '- W W | desgaste com {Q} quando ele for farmar | use {R} de longe, sem entrar na luta',
  Darius:
    'E E - | acerte a lâmina de {Q} e mantenha a troca: o sangramento acumulado favorece você | {R} executa melhor com o sangramento cheio',
  Diana:
    'E E W | acerte {Q} e só entre com {E} no alvo marcado | entre com {E} primeiro e só depois use {R}, para puxar mais gente',
  DrMundo:
    '- - - | jogue {Q} por entre as tropas e farme sem pressa | use {R} ainda com vida sobrando, não no último instante',
  Draven:
    'E E E | pegue os machados de {Q} e force trocas cedo: é o seu melhor momento | {R} acerta na ida e na volta: use em quem recua',
  Ekko: 'W E W | acerte {Q} na ida e na volta e entre com {E} só para trocas curtas | {R} cura e leva você para trás: entre sabendo onde vai voltar',
  Elise:
    'E E E | desgaste com {Q} e só vire aranha com o alvo preso | o seu auge é cedo: use a vantagem para ajudar outra rota',
  Ezreal:
    '- E E | acerte {Q} por fora das tropas, no alcance máximo | {R} limpa a onda ou finaliza de longe: não entre para usar',
  Fiora:
    'W W W | acerte os pontos vitais com {Q} e recue | {R} cura se você acertar os pontos: use quando puder rodear o alvo',
  Fizz: 'E E E | espere ter as três habilidades para brigar e entre com {Q} e {W} | jogue {R} primeiro e só entre se ela grudar',
  Galio:
    'E E W | acerte {Q} no rival junto com as tropas | {R} salva aliado de longe: olhe o mapa antes de brigar',
  Gangplank:
    '- W W | desgaste com {Q} e exploda barris de {E} quando ele for farmar | {R} ajuda qualquer rota: fique de olho no mapa',
  Garen: 'Q Q W | chegue com {Q} e gire com {E} | {R} finaliza: quanto menos vida ele tiver, mais dano',
  Gnar: '- E E | acerte {Q} e recue, deixando a raiva encher para a transformação | {R} só sai transformado: jogue o alvo contra a parede',
  Gragas:
    'E E E | acerte {Q} e bata com {W} carregado | {R} joga gente para longe: use para separar um alvo do time',
  Graves: '- E E | use {Q} perto de parede, para explodir na hora | {R} finaliza e empurra você para trás',
  Gwen: '- E W | bata nas tropas antes de {Q} e acerte com o centro | {R} sai três vezes: use em luta longa, sem gastar tudo de uma vez',
  Heimerdinger:
    'E E E | monte as torretas de {Q} perto das tropas e só brigue ao lado delas | {R} com {Q} vira a luta perto das torretas',
  Hwei: 'E E E | desgaste com {Q} no limite do alcance | {R} cresce em volta do alvo: acerte em quem estiver perto dos outros',
  Illaoi:
    'E E - | brigue perto dos tentáculos e puxe a alma com {E} | {R} rende com vários por perto: não recue na hora da luta',
  Irelia:
    'E E W | use {Q} em tropas com pouca vida até chegar nele | {R} marca quem acertar e deixa você pular de novo com {Q}',
  Janna:
    'Q Q Q | incomode com {W} e use {E} quando o seu atirador for bater | {R} afasta todo mundo: use para desfazer a entrada deles',
  JarvanIV:
    'E E W | jogue {E} e puxe-se até ela com {Q}, levantando quem estiver no caminho | {R} fecha um alvo na arena: use em quem não tem fuga',
  Jax: 'E E E | farme com calma no começo e entre com {Q} e {W} | {R} rende em luta longa: ative no começo dela',
  Jayce:
    '- E E | troque de longe com {Q}, no modo canhão | você não ganha ultimate nova: use a vantagem antes de eles chegarem ao 6',
  Jhin: 'W W W | use {Q} com as tropas quase mortas e bata com a quarta bala | {R} é para finalizar de longe, com eles presos ou fugindo',
  Jinx: '- E E | troque para o foguete com {Q} e bata de longe | {R} finaliza de qualquer lugar do mapa: olhe as outras rotas',
  KSante:
    'W E W | acerte {Q} de longe até a versão que puxa | {R} leva um alvo embora, mas deixa você com menos defesa',
  Kaisa:
    '- E - | use {Q} quando o alvo estiver sem tropas por perto | {R} leva você até perto do alvo: use para terminar, não para começar',
  Kalista:
    '- - - | bata pulando a cada ataque e arranque as lanças com {E} | {R} puxa o seu suporte: salva ele ou começa a luta',
  Karma:
    'W E E | acerte {Q} com {R} ativa: você tem as duas desde cedo | você já tinha ultimate: no 6 deles, jogue mais recuado',
  Karthus:
    '- W W | acerte {Q} em alvo isolado, sem tropas perto | {R} acerta o mapa todo: olhe quem está com pouca vida',
  Kassadin:
    '- E - | até o 6, farme e use {Q} para segurar dano mágico | a rota muda agora: {R} entra e sai em poucos segundos',
  Katarina:
    'E E - | pule com {E} só até uma adaga de {Q} já no chão | use {R} depois que eles gastarem os controles',
  Kayle:
    '- W W | aceite perder tropas e use {Q} para manter distância | agora você ataca de longe: guarde {R} para não morrer na luta',
  Kennen: 'E E E | acerte {Q} e complete com {W} para juntar marcas | use {R} já no meio deles',
  Kled: 'Q E E | acerte {Q} e fique colado até a corrente puxar | {R} leva o time junto: chame alguém',
  KogMaw:
    '- E E | só bata com {W} ativo, do alcance máximo | {R} desgasta quem está com pouca vida antes da luta',
  Leblanc:
    'E W E | marque com {Q}, detone com {W} e volte | {R} repete uma habilidade sua: dano com {Q}, controle com {E}',
  Leona:
    'E E W | entre com {E} e prenda com {Q} quando o atirador puder seguir | {R} só atordoa no centro: use em quem já estiver preso',
  Lissandra:
    'E E W | desgaste com {Q} através das tropas | {R} prende um inimigo ou salva você: decida antes de entrar',
  Locke: 'E E W | marque com {Q} e gaste a marca batendo | {R} pode executar: use com o alvo já machucado',
  Lucian:
    '- E E | use uma habilidade por vez e bata entre elas | {R} precisa de linha livre: use em quem estiver lento ou preso',
  Lulu: 'W W W | acerte {Q} e bata junto com o atirador, com {E} nele | {R} salva quem for pulado e levanta quem estiver em volta',
  Lux: 'Q Q Q | desgaste com {E} de longe | {R} garante o dano em quem {Q} prender',
  Malphite:
    '- - - | desgaste com {Q} enquanto tiver mana e aguente a rota | {R} começa qualquer luta: combine com quem estiver perto',
  Malzahar:
    '- - Q | infecte com {E} e deixe os bichos de {W} empurrarem a onda | {R} prende um alvo por completo: chame o caçador antes',
  Maokai:
    'W W Q | jogue {E} nas moitas e deixe eles passarem | use {R} de longe, para começar a luta ou cortar a fuga',
  Mel: 'E E W | acerte {Q} de longe para acumular dano | {R} acerta todos que você marcou, longe ou perto: marque antes',
  Milio:
    'Q Q Q | use {E} no atirador logo antes de ele bater | {R} tira controle dos aliados: guarde para a entrada deles',
  MissFortune:
    '- E E | acerte {Q} em tropa quase morta com o rival atrás | use {R} em quem estiver preso: qualquer controle interrompe você',
  MonkeyKing:
    'E W W | entre com {E}, bata com {Q} e saia | {R} levanta quem estiver em volta: use no meio do grupo',
  Mordekaiser:
    'E E W | acerte {Q} em alvo sozinho: machuca mais | {R} isola um inimigo: leve quem decide a luta',
  Morgana:
    'Q Q E | use {W} em quem {Q} prender | {R} precisa de você perto deles até atordoar: entre com proteção',
  Naafiri: 'E E - | acerte {Q} duas vezes no mesmo alvo | {R} alcança de longe: use em quem estiver sozinho',
  Nami: 'Q Q Q | use {W} para curar e machucar de uma vez e {E} no atirador antes de ele bater | {R} começa a luta de longe ou corta a perseguição',
  Nasus:
    'W W W | farme com {Q} e evite trocas longas | {R} deixa você bem mais resistente: ative no começo da luta',
  Nautilus:
    'Q Q W | acerte {Q} e bata: o primeiro ataque prende | {R} vai atrás do alvo: escolha quem não tem fuga',
  Neeko: 'E E E | desgaste com {Q} em cima das tropas | prepare {R} fora da visão deles e só então entre',
  Nilah:
    '- W W | fique colado no suporte e só brigue de perto | {R} puxa todos para você: use com o parceiro ao lado',
  Olaf: '- W W | jogue {Q} e pegue o machado de volta para repetir | {R} ignora controle: use quando tentarem prender você',
  Orianna:
    '- E E | deixe a bola entre vocês e use {Q} com {W} | {R} puxa para a bola: posicione antes, não na hora',
  Ornn: 'E E W | acerte {Q} e bata no pilar com {E} para levantar | {R} volta na segunda ativação: mire em quem importa',
  Pantheon:
    'W W E | acerte {Q} de longe e entre com {W} quando ele estiver machucado | {R} chega em outra rota: olhe o mapa',
  Poppy: 'E E W | empurre com {E} contra a parede para atordoar | {R} carregada tira um inimigo da luta',
  Pyke: 'Q Q E | chegue pelo lado com {W} e puxe com {Q} carregado | {R} executa quem estiver com pouca vida e pode sair de novo',
  Qiyana:
    'E E - | pegue um elemento com {W} antes de trocar com {Q} | {R} atordoa perto de parede, moita ou rio: leve a luta para lá',
  Quinn: 'E E E | cegue com {Q} e bata no alvo marcado | use {R} para chegar rápido em outra rota',
  Rakan: 'W W E | acerte {Q} para poder curar | comece com {R} e levante com {W}',
  Rell: 'W W - | atordoe com {Q} e só caia em cima com {W} se o atirador puder seguir | {R} puxa o grupo: use já no meio deles',
  Renata: 'Q Q Q | use {E} para proteger e desgastar | {R} faz eles se atacarem: use com o grupo junto',
  Renekton:
    'W E E | junte fúria e troque com {W} e {Q}, saindo antes da resposta | {R} dá vida extra: ative antes de tomar o dano',
  Riven:
    'W E E | faça trocas curtas com {Q} e {W} | {R} finaliza na segunda ativação: guarde para o fim da luta',
  Rumble:
    '- - W | deixe o calor alto sem passar do limite e encoste com {Q} | jogue {R} no caminho de fuga deles',
  Ryze: 'W W W | marque com {E} e use {Q} para espalhar o dano | {R} leva aliados junto: chegue em outra rota de surpresa',
  Samira:
    'E E W | fique atrás do suporte e entre com {E} só com alguém preso | varie ataques e habilidades antes: {R} só libera com a nota máxima',
  Senna:
    'W W W | bata, colete as almas e use {Q} para machucar e curar | {R} atravessa o mapa e protege aliados na linha',
  Seraphine:
    'E E W | desgaste com {Q}; a terceira habilidade sai em dobro | {R} vai mais longe a cada campeão atingido, aliado ou inimigo',
  Sett: 'E E W | bata com {Q} ativo e aceite a troca de perto | {R} joga um alvo em cima dos outros: escolha o mais resistente',
  Shaco: '- Q Q | arme caixas de {W} nas moitas | {R} cria uma cópia: deixe ela levar o primeiro controle',
  Shen: 'E E W | troque logo depois de puxar a espada com {Q} | {R} salva um aliado longe: olhe a vida do time',
  Singed:
    'E E W | faça ele correr no veneno de {Q}: não persiga em linha reta | {R} deixa você resistente: ative e corra no meio deles',
  Sion: 'Q Q W | empurre a onda com {Q} e acerte {E} de longe | {R} chega de longe: use para entrar numa luta já começada',
  Sivir:
    '- E E | desgaste com {Q} em linha com as tropas | {R} acelera o time: use para começar ou sair da luta',
  Smolder:
    '- E E | acumule {Q} em tropas e no rival sem se expor | {R} acerta em linha: use em quem estiver preso ou lento',
  Sona: '- - W | use {Q}, bata uma vez e saia | {R} atordoa em linha: use para parar a entrada ou começar com Flash',
  Soraka:
    'E E E | acerte {Q} antes de curar: devolve a sua vida | {R} cura o time em qualquer lugar: olhe as outras rotas',
  Swain:
    'E E E | use {Q} de perto e {W} em quem estiver preso | {R} rende em luta longa: entre com alguém segurando eles',
  Sylas:
    'E E E | bata entre uma habilidade e outra e use {W} para curar | {R} rouba a ultimate deles: decida qual antes da luta',
  Syndra: 'E E E | desgaste com {Q} quando ele for farmar | {R} mata quem já está machucado: desgaste antes',
  TahmKench:
    'W W E | acerte {Q} de longe e bata até marcar três vezes | {R} engole: tira um inimigo da luta ou salva um aliado',
  Taliyah:
    'W W E | desgaste com {Q} e jogue para trás com {W} quem avançar | {R} fecha o caminho ou leva você a outra rota',
  Talon:
    '- - - | acerte {W} na volta e entre com {Q} | {R} esconde você: entre, espere as lâminas e finalize',
  Taric:
    'E E E | bata entre um {Q} e outro para curar mais | {R} demora a proteger: ative antes de a luta estourar',
  Teemo:
    '- W Q | bata para envenenar e recue antes da resposta | espalhe {R} nas moitas e no caminho do caçador',
  Thresh:
    'Q Q E | acerte {Q} e só vá atrás se o atirador puder seguir | {R} em volta de quem estiver preso fecha a fuga',
  Tristana: 'W W W | coloque {E} e bata até explodir, com {Q} ativo | {R} empurra quem entrar ou finaliza',
  Trundle:
    'E E E | morda com {Q} e brigue dentro de {W} | {R} rouba resistência: use no mais resistente deles',
  Tryndamere:
    'E E E | junte fúria nas tropas antes de brigar | {R} segura a morte por alguns segundos: use no limite, não antes',
  TwistedFate:
    'W - - | desgaste com {Q} e use a carta dourada de {W} quando alguém puder seguir | {R} leva você a outra rota: avise antes',
  Twitch:
    '- Q W | acumule veneno batendo e exploda com {E} | chegue camuflado com {Q} e abra {R} com eles em linha',
  Udyr: 'E - W | faça trocas curtas e use a versão forte de uma postura por vez | {R} é mais uma postura: escolha entre causar dano e aguentar',
  Urgot: 'E E E | acerte {Q} e brigue de perto com {W} | {R} prende de longe e executa quando a vida cair',
  Varus:
    '- E E | carregue {Q} de longe e acerte quem já levou ataques | {R} prende e espalha: segure quem entrar',
  Vayne:
    'E E E | role com {Q} para bater e recuar; o terceiro acerto machuca mais | {R} esconde você ao rolar: use em luta longa',
  Veigar: 'E E E | farme com {Q} para acumular poder | {R} mata quem já está machucado: desgaste antes',
  Velkoz:
    'E E E | acerte {Q} de lado, dividindo o tiro | use {R} com alguém preso: qualquer controle interrompe você',
  Vex: 'E W W | desgaste com {Q} de longe | {R} leva você até o alvo: marque só quem puder matar',
  Viktor:
    '- W W | acerte {E} de longe e use {Q} quando ele chegar perto | {R} segue o alvo: use com ele preso ou lento',
  Vladimir:
    '- W W | use {Q} sempre que voltar; a versão cheia cura mais | use {R} antes do resto: ela aumenta o dano que vem depois',
  Volibear:
    'Q Q E | corra com {Q} e morda duas vezes com {W} | {R} desliga torres perto: boa hora para mergulhar',
  Warwick:
    'E E E | bata e cure com {Q}: você aguenta bem a luta longa | {R} prende quem acertar: use com alguém perto',
  Xayah:
    'E E E | deixe penas atrás do rival com {Q} e ataques | {R} desvia de tudo por um instante: guarde para a entrada deles',
  Xerath: 'E E E | desgaste com {Q} no alcance máximo | {R} deixa você parado: use de longe e em segurança',
  Yasuo:
    '- W W | junte {Q} nas tropas e entre pulando nelas com {E} | {R} precisa de alguém no ar: combine com quem levanta',
  Yone: 'E E W | junte {Q} e troque com {E}, voltando em seguida | {R} acerta em linha: espere eles se alinharem',
  Yorick:
    'W W W | acerte {E} e mande os espíritos junto | {R} empurra a rota com você: pressione o lado do mapa',
  Yunara:
    '- E E | bata com {Q} ativo quando ele for farmar | {R} melhora tudo e dá um avanço: entre com saída garantida',
  Yuumi:
    '- E E | acerte {Q} de dentro do parceiro e só saia em segurança | use {R} com o parceiro indo para cima deles',
  Zaahen: 'W E E | use {Q} duas vezes: a segunda levanta | {R} cura pelo dano: acerte o maior número deles',
  Zac: 'E E Q | use {W} perto deles e pegue os pedaços para curar | {R} atrapalha o grupo inteiro: use já no meio deles',
  Zed: 'W W W | desgaste com {Q} no limite do alcance | {R} marca e deixa uma sombra para voltar: entre sabendo por onde sair',
  Zeri: '- E E | bata com o ataque carregado e desgaste com {W} | {R} rende em luta longa, com vários por perto',
  Ziggs:
    '- W W | desgaste com {Q} e proteja o caminho com {E} | {R} limpa a onda ou ajuda outra rota de longe',
  Zilean:
    'Q - E | junte duas bombas de {Q}, com {W} no meio, para atordoar | {R} salva quem for focado: use antes da morte, não depois',
  Zoe: 'E E E | acerte {Q} de longe, melhor ainda em quem estiver dormindo | {R} volta para o mesmo lugar: use para alcançar, não para fugir',
  Zyra: 'E E E | plante com {W} e ative com {Q} | {R} levanta o grupo: use onde já houver plantas',
};

export const SELVA = {
  Aatrox: 'chegue pelo lado e acerte {W} antes de {Q} | {R} rende em luta longa: entre com vida',
  Ambessa:
    'avance entre as habilidades e use {E} para deixar o alvo lento | {R} pega o alvo mais distante da linha: confira quem está atrás',
  Amumu: 'as duas cargas de {Q} já fazem o gank | {R} pede dois ou mais juntos: prefira as rotas cheias',
  Belveth:
    'use {W} para levantar e só então avance com {Q} | {R} depende do que você come: não deixe o objetivo do rio de graça',
  Briar:
    'atordoe com {Q} e guarde {E} para não morrer no frenesi | {R} leva você de longe até o alvo: use só com aliado perto',
  Chogath:
    'espere o controle do aliado para acertar {Q} | {R} dá vida extra: use em campos e abates garantidos',
  Darius:
    'chegue por trás e puxe com {E} | {R} executa melhor com o sangramento cheio: não comece a luta com ela',
  Diana: 'acerte {Q} e entre com {E} no alvo marcado | entre antes de usar {R}, para puxar mais gente',
  DrMundo:
    'acerte {Q} para chegar: sem isso, volte a farmar | use {R} ainda com vida sobrando e entre na frente',
  Ekko: 'deixe {W} pronto antes de aparecer e entre com {E} | {R} leva você para trás: entre sabendo onde vai voltar',
  Elise:
    'você é mais forte agora: prenda com {E} e vire aranha | sem ultimate nova: transforme a vantagem em objetivo',
  Evelynn:
    'antes do 6, farme e só apareça em rota avançada, com {W} | agora você chega camuflada: marque com {W} e espere carregar',
  Fiddlesticks:
    'chegue pela moita, sem ser visto, e assuste com {Q} | use {R} de fora da visão deles, nunca de frente',
  Fizz: 'entre com {Q} e guarde {E} para sair | jogue {R} primeiro e só entre se ela grudar',
  Gragas:
    'atordoe com {E}: com Flash, quase não dá para desviar | {R} separa um alvo do time ou joga ele para o seu',
  Graves: 'entre com {E} e acerte {Q} perto de parede | {R} finaliza: não abra a luta com ela',
  Gwen: 'farme mais do que ganka: só entre em rota avançada, com {E} | {R} sai três vezes: brigue por bastante tempo',
  Hecarim: 'ganhe velocidade com {E} antes de aparecer | {R} assusta o grupo: entre por trás',
  Ivern:
    'prenda com {Q} e deixe o aliado chegar no alvo | {R} chama a Daisy: deixe ela levar o dano na frente',
  JarvanIV: 'use {E} e {Q} juntos para levantar o alvo | {R} fecha a arena: use em quem já gastou a fuga',
  Jax: 'ative {E} antes de pular com {Q} | {R} rende em luta longa: ative no começo',
  Jayce: 'acerte {Q} de longe e termine de perto | sem ultimate nova: use a vantagem do começo em objetivos',
  Karthus:
    'farme e só ajude quando {W} puder segurar o alvo | {R} ganha luta em qualquer rota: avise antes de usar',
  Kayn: 'atravesse a parede com {E} e chegue por trás | {R} tira você de perigo por um instante e finaliza',
  Khazix:
    'procure quem estiver sozinho: {Q} machuca muito mais | {R} esconde você: use para entrar e para sair',
  Kindred: 'marque com {E} e bata três vezes | {R} impede qualquer morte na área, inclusive a deles',
  LeeSin: 'acerte {Q} e guarde {W} para sair ou alcançar | {R} chuta: jogue o alvo para dentro do seu time',
  Lillia:
    'junte velocidade nos campos e acerte {E} de longe | espalhe a marca com {Q} e só então faça dormir com {R}',
  Locke: 'entre com {E} e gaste as marcas de {Q} batendo | {R} pode executar: use com o alvo já machucado',
  Malphite: 'chegue com {Q}, que rouba velocidade, e bata | {R} começa a luta de longe: mire em dois ou mais',
  MasterYi:
    'antes do 6, farme e só entre depois do controle de um aliado | {R} acelera e ignora lentidão: entre depois que gastarem os controles',
  MonkeyKing: 'chegue com {W} e entre com {E} | {R} levanta quem estiver em volta: use no meio do grupo',
  Naafiri: 'entre com {E} e acerte {Q} duas vezes | {R} alcança de longe: procure quem estiver sozinho',
  Nidalee:
    'acerte {Q} de longe antes de virar puma | você já é forte cedo: invada e pegue objetivos antes que eles cresçam',
  Nocturne: 'cole no alvo até {E} assustar | {R} chega de longe em qualquer rota avançada: avise antes',
  Nunu: 'role {W} desde longe para levantar o alvo | {R} precisa de alguém preso ou de eles não verem você',
  Pantheon: 'atordoe com {W} e complete com {Q} | {R} chega em outra rota de surpresa: olhe o mapa',
  Qiyana:
    'pegue a água do rio ou a moita com {W} antes de entrar | {R} atordoa perto de parede: lute no rio e na selva',
  Quinn:
    'marque com {E} e não fique perto do alvo | {R} deixa você atravessar o mapa rápido: apareça em várias rotas',
  Rammus:
    'chegue rolando com {Q} e provoque com {E} | {R} ajuda a chegar em mais de um: entre com velocidade',
  RekSai: 'chegue por baixo da terra e levante o alvo ao sair com {W} | {R} alcança quem você já machucou',
  Rengar:
    'salte da moita e guarde {E} para quem fugir | {R} mostra e alcança o alvo: vá em quem estiver sozinho',
  Sejuani:
    'entre com {Q} e peça para o aliado corpo a corpo bater junto | {R} de longe começa a luta: mire em quem não tem fuga',
  Shaco:
    'chegue invisível com {Q} e deixe uma caixa de {W} na fuga | {R} engana: faça eles gastarem controle na cópia',
  Shyvana:
    'farme bem e só entre com {E} acertado | {R} transforma você: use para chegar e brigar por objetivo',
  Sion: 'carregue {Q} de fora da visão | {R} vem de longe: avise a rota antes de correr',
  Skarner:
    'carregue com {E} pela parede e bata o alvo no terreno | {R} arrasta até o seu time: escolha quem decide a luta',
  Sylas: 'prenda com {E} e cure com {W} | {R} rouba a ultimate deles: decida qual antes da luta',
  Taliyah: 'jogue o alvo sobre as pedras de {E} com {W} | {R} fecha a saída ou leva você a outra rota',
  Talon: 'pule paredes com {E} e chegue por onde não há visão | {R} esconde você: entre em alvo sozinho',
  Teemo: 'cegue com {Q} e bata: evite luta de frente | espalhe {R} no rio e nas entradas da selva deles',
  Trundle: 'corte a fuga com {E} e morda com {Q} | {R} rouba resistência: use no mais resistente deles',
  Udyr: 'chegue com {E} e atordoe no primeiro ataque | {R} machuca em área: escolha entre ela e aguentar com {W}',
  Vi: 'carregue {Q} de fora da visão | {R} trava em um alvo e não dá para parar: escolha quem decide a luta',
  Viego:
    'chegue escondido na névoa de {E} e atordoe com {W} | {R} finaliza: abate seu vira um corpo novo para usar',
  Volibear: 'corra com {Q} e jogue {E} no pé do alvo | {R} desliga torres perto: boa hora para mergulhar',
  Warwick:
    'vá primeiro em rota com inimigo machucado: {W} acelera você | {R} prende quem acertar: chegue já correndo',
  XinZhao: 'acerte {W} para ficar mais fácil entrar com {E} | {R} afasta os outros: isole um alvo',
  Zaahen: 'puxe com {W} e levante com o segundo {Q} | {R} cura pelo dano: acerte o maior número deles',
  Zac: 'salte com {E} de fora da visão | {R} atrapalha o grupo inteiro: entre com {E} e use em seguida',
  Zed: 'mande {W} na frente e acerte {Q} e {E} pelos dois | {R} marca um alvo: vá em quem estiver sozinho',
  Zyra: 'prenda com {E} e plante por cima com {W} | {R} levanta o grupo: use em corredor da selva ou objetivo',
};

const separar = texto => texto.split('|').map(parte => parte.trim());

export function daRota(chave) {
  if (!Object.hasOwn(ROTA, chave)) return null;
  const [teclas, troca, seis] = separar(ROTA[chave]);
  const [ameaca, abertura, guarda] = teclas.split(' ').map(tecla => (tecla === '-' ? null : tecla));
  return { ameaca, abertura, guarda, troca, seis };
}

export function daSelva(chave) {
  if (!Object.hasOwn(SELVA, chave)) return null;
  const [troca, seis] = separar(SELVA[chave]);
  return { troca, seis };
}
