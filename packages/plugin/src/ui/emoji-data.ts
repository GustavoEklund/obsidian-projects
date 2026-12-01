import { normalizeText } from '@oprojects/core';
import { getLocale } from '../i18n';

/** The emoji picker's data: a curated set (what a project icon needs, not all of Unicode), searchable in two languages. */

export const CATEGORY_IDS = [
  'smileys',
  'people',
  'animals',
  'food',
  'activities',
  'travel',
  'objects',
  'symbols',
  'flags',
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

/** An emoji that stands for each category on its tab. */
export const CATEGORY_GLYPHS: Record<CategoryId, string> = {
  smileys: '😀',
  people: '👋',
  animals: '🐶',
  food: '🍔',
  activities: '⚽',
  travel: '🚗',
  objects: '💡',
  symbols: '❤️',
  flags: '🏁',
};

export interface Emoji {
  /** The emoji itself (a sequence of code points; text-style pictographs carry their emoji variation selector). */
  char: string;
  /** Short English name. */
  en: string;
  /** Short Portuguese name. */
  pt: string;
  /** Everything a query is matched against, lower case and without accents: both names and the extra words. */
  haystack: string;
}

export interface EmojiCategory {
  id: CategoryId;
  emojis: readonly Emoji[];
}

/**
 * One line per emoji: `emoji|English name|nome em português|extra search words`. The extra words are English and
 * Portuguese and are written without accents (a search ignores them anyway). Every line has all four parts.
 */
const RAW: Record<CategoryId, readonly string[]> = {
  smileys: [
    '😀|grinning face|rosto sorrindo|smile happy feliz sorriso',
    '😃|smiling face with open mouth|rosto sorridente|happy joy alegre',
    '😄|grinning face with smiling eyes|sorriso com olhos sorridentes|happy laugh rir',
    '😁|beaming face|rosto radiante|grin dentes',
    '😆|grinning squinting face|rindo de olhos fechados|laugh haha gargalhada',
    '😅|grinning face with sweat|sorriso com suor|relief alivio',
    '🤣|rolling on the floor laughing|rolando de rir|lol rofl kkk',
    '😂|face with tears of joy|chorando de rir|lol laugh cry',
    '🙂|slightly smiling face|levemente sorridente|smile sorriso',
    '🙃|upside-down face|rosto de cabeça para baixo|silly irony ironia',
    '😉|winking face|piscadinha|wink piscar',
    '😊|smiling face with smiling eyes|sorrindo com olhos sorridentes|blush happy',
    '😇|smiling face with halo|rosto com auréola|angel anjo innocent inocente',
    '🥰|smiling face with hearts|sorrindo com corações|love amor adore', // language-gate: allow
    '😍|smiling face with heart-eyes|olhos de coração|love amor apaixonado', // language-gate: allow
    '🤩|star-struck|deslumbrado|wow amazing estrela',
    '😘|face blowing a kiss|mandando beijo|kiss beijo',
    '😋|face savoring food|saboreando|yum delicious gostoso',
    '😜|winking face with tongue|piscando com língua|crazy louco',
    '🤪|zany face|rosto maluco|crazy wild doido',
    '🤗|hugging face|rosto abracando|hug abraco',
    '🤔|thinking face|rosto pensativo|think hmm pensar',
    '🤨|face with raised eyebrow|sobrancelha levantada|skeptical duvida',
    '😐|neutral face|rosto neutro|meh',
    '😏|smirking face|sorrindo de lado|smug',
    '😒|unamused face|rosto entediado|bored',
    '🙄|face with rolling eyes|revirando os olhos|eyeroll',
    '😬|grimacing face|fazendo careta|awkward',
    '😌|relieved face|rosto aliviado|calm relief',
    '😴|sleeping face|rosto dormindo|sleep zzz dormir sono',
    '😷|face with medical mask|rosto com máscara|sick doente mask',
    '🤒|face with thermometer|rosto com termômetro|fever febre',
    '🤯|exploding head|cabeça explodindo|mind blown',
    '🥳|partying face|rosto festejando|party celebrate festa',
    '😎|smiling face with sunglasses|óculos escuros|cool legal',
    '🤓|nerd face|rosto nerd|geek',
    '🧐|face with monocle|rosto com monóculo|inspect',
    '😮|face with open mouth|boca aberta|surprise surpresa',
    '😲|astonished face|rosto atônito|shock',
    '😳|flushed face|rosto corado|embarrassed vergonha',
    '🥺|pleading face|rosto suplicante|please pedir',
    '😢|crying face|rosto chorando|sad tear triste',
    '😭|loudly crying face|chorando alto|sob cry',
    '😱|face screaming in fear|gritando de medo|scream horror',
    '😤|face with steam from nose|bufando|angry triumph',
    '😡|pouting face|rosto furioso|angry rage raiva',
    '🤬|face with symbols on mouth|xingando|swear curse',
    '😈|smiling face with horns|sorrindo com chifres|devil demon diabo',
    '💀|skull|caveira|dead death morte',
    '👻|ghost|fantasma|halloween boo',
    '🤖|robot|robô|bot ai ia',
    '👽|alien|alienígena|extraterrestre ufo',
    '💩|pile of poo|coco|poop',
    '🙈|see-no-evil monkey|macaco que não vê|monkey macaco', // language-gate: allow
  ],
  people: [
    '👋|waving hand|mão acenando|hello hi oi tchau wave', // language-gate: allow
    '✋|raised hand|mão levantada|stop high five pare', // language-gate: allow
    '👌|ok hand|sinal de ok|perfect perfeito',
    '✌️|victory hand|mão em v|peace paz', // language-gate: allow
    '🤞|crossed fingers|dedos cruzados|luck sorte',
    '🤘|sign of the horns|sinal de chifres|rock metal',
    '👈|backhand index pointing left|apontando para noite à noite esquerda|left esquerda',
    '👉|backhand index pointing right|apontando para noite à noite direita|right direita',
    '👆|backhand index pointing up|apontando para cima|up cima',
    '👇|backhand index pointing down|apontando para baixo|down baixo',
    '☝️|index pointing up|indicador para cima|one um',
    '👍|thumbs up|joinha|like approve curtir aprovado yes sim',
    '👎|thumbs down|polegar para baixo|dislike reprovado no nao',
    '✊|raised fist|punho levantado|power forca',
    '👊|oncoming fist|punho|punch soco',
    '👏|clapping hands|palmas|applause aplauso',
    '🙌|raising hands|mãos para cima|celebrate celebrar hooray', // language-gate: allow
    '🤝|handshake|aperto de mão|deal acordo partnership parceria', // language-gate: allow
    '🙏|folded hands|mãos juntas|pray thanks please obrigado rezar', // language-gate: allow
    '💪|flexed biceps|bíceps flexionado|strong forte muscle',
    '✍️|writing hand|mão escrevendo|write escrever', // language-gate: allow
    '🧠|brain|cérebro|mind smart inteligente',
    '👀|eyes|olhos|look watch ver',
    '👁️|eye|olho|see',
    '👤|bust in silhouette|silhueta de busto|user person usuario pessoa',
    '👥|busts in silhouette|silhuetas de bustos|users team time grupo people',
    '🧑‍💻|technologist|tecnólogo|developer programmer programador dev coder',
    '👨‍💻|man technologist|homem tecnólogo|developer programmer programador dev coder',
    '👩‍💻|woman technologist|mulher tecnóloga|developer programmer programadora dev coder',
    '🧑‍🚀|astronaut|astronauta|space espaco',
    '🧑‍🎨|artist|artista|painter designer pintor',
    '🧑‍🔬|scientist|cientista|research pesquisa lab',
    '🕵️|detective|detetive|spy espiao investigar',
    '🦸|superhero|super-heroi|hero heroi',
  ],
  animals: [
    '🐶|dog face|cachorro|puppy dog cao',
    '🐱|cat face|gato|kitten cat',
    '🐭|mouse face|rato|mouse',
    '🐰|rabbit face|coelho|bunny',
    '🦊|fox|raposa|fox',
    '🐻|bear|urso|bear',
    '🐼|panda|panda|panda',
    '🐯|tiger face|tigre|tiger',
    '🦁|lion|leão|lion', // language-gate: allow
    '🐸|frog|sapo|frog',
    '🐧|penguin|pinguim|linux tux',
    '🐦|bird|pássaro|bird ave twitter',
    '🦅|eagle|águia|eagle',
    '🦉|owl|coruja|owl wise',
    '🐴|horse face|cavalo|horse',
    '🦄|unicorn|unicórnio|unicorn',
    '🐝|honeybee|abelha|bee',
    '🐛|bug|lagarta|bug caterpillar inseto',
    '🦋|butterfly|borboleta|butterfly',
    '🐌|snail|caracol|slow lento',
    '🐞|lady beetle|joaninha|ladybug',
    '🐜|ant|formiga|ant',
    '🐢|turtle|tartaruga|turtle',
    '🐍|snake|cobra|snake python',
    '🦖|t-rex|tiranossauro|dinosaur dinossauro',
    '🐙|octopus|polvo|octopus',
    '🦀|crab|caranguejo|crab rust',
    '🐠|tropical fish|peixe tropical|fish peixe',
    '🐬|dolphin|golfinho|dolphin',
    '🐳|spouting whale|baleia|whale',
    '🦈|shark|tubarão|shark', // language-gate: allow
    '🐘|elephant|elefante|elephant',
    '🌵|cactus|cacto|desert deserto',
    '🎄|christmas tree|árvore de natal|tree natal',
    '🌲|evergreen tree|pinheiro|tree arvore pine',
    '🌳|deciduous tree|árvore|tree arvore',
    '🌴|palm tree|palmeira|tropical',
    '🌱|seedling|muda|plant planta grow crescer',
    '🌿|herb|erva|plant planta',
    '🍀|four leaf clover|trevo de quatro folhas|luck sorte',
    '🍁|maple leaf|folha de bordo|autumn outono canada',
    '🌸|cherry blossom|flor de cerejeira|flower flor spring',
    '🌹|rose|rosa|flower flor',
    '🌻|sunflower|girassol|flower flor',
    '💐|bouquet|buquê de flores|flowers flores',
    '🍄|mushroom|cogumelo|mushroom',
    '🌍|globe showing europe-africa|globo europa e África|earth world mundo terra',
    '🌙|crescent moon|lua crescente|moon night lua noite',
    '☀️|sun|sol|sunny ensolarado',
    '☁️|cloud|nuvem|cloud weather cloud',
    '❄️|snowflake|floco de neve|snow neve cold frio',
    '💧|droplet|gota|water agua',
    '🌊|water wave|onda|ocean sea mar oceano',
    '🌈|rainbow|arco-íris|rainbow',
  ],
  food: [
    '🍏|green apple|maçã verde|apple fruit fruta', // language-gate: allow
    '🍎|red apple|maçã vermelha|apple fruit fruta', // language-gate: allow
    '🍊|tangerine|tangerina|orange laranja fruit',
    '🍋|lemon|limão|fruit fruta', // language-gate: allow
    '🍌|banana|banana|fruit fruta',
    '🍉|watermelon|melancia|fruit fruta',
    '🍇|grapes|uvas|fruit fruta',
    '🍓|strawberry|morango|fruit fruta',
    '🍒|cherries|cerejas|fruit fruta',
    '🍍|pineapple|abacaxi|fruit fruta',
    '🍅|tomato|tomate|vegetable',
    '🥑|avocado|abacate|vegetable',
    '🥕|carrot|cenoura|vegetable',
    '🌽|ear of corn|milho|corn',
    '🌶️|hot pepper|pimenta|spicy picante',
    '🍞|bread|pão|bread', // language-gate: allow
    '🧀|cheese wedge|queijo|cheese',
    '🥚|egg|ovo|egg',
    '🍳|cooking|ovo frito|fried egg frigideira',
    '🍗|poultry leg|coxa de frango|chicken frango',
    '🍔|hamburger|hambúrguer|burger lanche',
    '🍟|french fries|batata frita|fries',
    '🍕|pizza|pizza|pizza',
    '🌮|taco|taco|mexican mexicano',
    '🥗|green salad|salada|healthy saudavel',
    '🍝|spaghetti|espaguete|pasta macarrao',
    '🍜|steaming bowl|tigela fumegante|ramen noodles lamen',
    '🍲|pot of food|panela de comida|stew ensopado',
    '🍣|sushi|sushi|japanese japones',
    '🍦|soft ice cream|sorvete|ice cream',
    '🍩|doughnut|rosquinha|donut',
    '🍪|cookie|biscoito|cookie',
    '🎂|birthday cake|bolo de aniversario|cake bolo birthday',
    '🍰|shortcake|fatia de bolo|cake bolo',
    '🧁|cupcake|cupcake|cake',
    '🍫|chocolate bar|chocolate|chocolate',
    '🍿|popcorn|pipoca|movie cinema',
    '☕|hot beverage|café|coffee tea cha',
    '🥤|cup with straw|copo com canudo|soda refrigerante',
    '🍺|beer mug|caneca de cerveja|beer cerveja',
    '🍻|clinking beer mugs|brinde com cerveja|cheers beer',
    '🥂|clinking glasses|brinde|cheers champagne',
    '🍷|wine glass|taça de vinho|wine vinho',
    '🍸|cocktail glass|coquetel|cocktail drink',
  ],
  activities: [
    '⚽|soccer ball|bola de futebol|football futebol',
    '🏀|basketball|basquete|basketball',
    '🏈|american football|futebol americano|football',
    '⚾|baseball|beisebol|baseball',
    '🎾|tennis|tênis|tennis',
    '🏐|volleyball|vôlei|volleyball',
    '⛳|flag in hole|golfe|golf',
    '🎯|bullseye|alvo|target goal meta objetivo',
    '🎮|video game|video game|game controller jogo',
    '🕹️|joystick|joystick|game arcade retro',
    '🎲|game die|dado|dice jogo',
    '♟️|chess pawn|peão de xadrez|chess xadrez strategy estrategia', // language-gate: allow
    '🧩|puzzle piece|quebra-cabeca|puzzle plugin',
    '🎨|artist palette|paleta de tintas|art arte design paint',
    '🎭|performing arts|artes cênicas|theater teatro',
    '🎬|clapper board|claquete|movie film filme cinema',
    '🎤|microphone|microfone|sing karaoke cantar',
    '🎧|headphone|fone de ouvido|music musica',
    '🎹|musical keyboard|teclado musical|piano music',
    '🥁|drum|bateria|music musica',
    '🎸|guitar|guitarra|music rock musica',
    '🏆|trophy|troféu|win winner vencedor',
    '🏅|sports medal|medalha|medal award',
    '🥇|1st place medal|medalha de ouro|gold first ouro primeiro',
    '🥈|2nd place medal|medalha de prata|silver second prata',
    '🥉|3rd place medal|medalha de bronze|bronze third',
    '🎖️|military medal|medalha militar|honor honra',
    '🎁|wrapped gift|presente|gift present',
    '🎉|party popper|festa|party celebrate celebrar tada',
    '🎊|confetti ball|bola de confete|party festa',
    '🎈|balloon|balão|party festa', // language-gate: allow
    '🎀|ribbon|laço|bow',
    '🎪|circus tent|circo|circus',
  ],
  travel: [
    '🚗|automobile|carro|car auto',
    '🚌|bus|ônibus|bus',
    '🏎️|racing car|carro de corrida|race fast rapido',
    '🚚|delivery truck|caminhão de entrega|truck delivery entrega', // language-gate: allow
    '🏍️|motorcycle|moto|motorbike',
    '🚲|bicycle|bicicleta|bike',
    '🚄|high-speed train|trem-bala|fast rapido',
    '🚀|rocket|foguete|launch space lancar espaco startup',
    '🛸|flying saucer|disco voador|ufo',
    '✈️|airplane|avião|plane flight voo', // language-gate: allow
    '🛩️|small airplane|avião pequeno|plane', // language-gate: allow
    '🚁|helicopter|helicóptero|helicopter',
    '🚢|ship|navio|ship boat barco',
    '⛵|sailboat|veleiro|sail boat barco',
    '⚓|anchor|âncora|anchor port porto',
    '🚦|vertical traffic light|semáforo|traffic light',
    '🚧|construction|construção|wip obra work in progress', // language-gate: allow
    '🗺️|world map|mapa-mundi|map mapa',
    '🧭|compass|bússola|navigation direction',
    '🏠|house|casa|home',
    '🏡|house with garden|casa com jardim|home',
    '🏢|office building|prédio comercial|building office escritorio empresa',
    '🏭|factory|fábrica|industry industria',
    '🏥|hospital|hospital|health saude',
    '🏦|bank|banco|money dinheiro',
    '🏫|school|escola|school',
    '🏰|castle|castelo|castle',
    '🗼|tokyo tower|torre de toquio|tower torre',
    '🌋|volcano|vulcão|volcano', // language-gate: allow
    '🏔️|snow-capped mountain|montanha com neve|mountain montanha',
    '⛰️|mountain|montanha|mountain',
    '🏝️|desert island|ilha deserta|island ilha beach praia',
    '🏖️|beach with umbrella|praia|beach sea',
    '🌆|cityscape at dusk|cidade ao entardecer|city cidade',
    '🌃|night with stars|noite estrelada|night noite',
    '🌅|sunrise|nascer do sol|sun sol dawn',
    '🌌|milky way|via láctea|galaxy galaxia space espaco',
  ],
  objects: [
    '💡|light bulb|lâmpada|idea ideia light luz',
    '🔦|flashlight|lanterna|light luz',
    '📱|mobile phone|celular|phone smartphone mobile',
    '💻|laptop|notebook|computer computador laptop',
    '🖥️|desktop computer|computador de mesa|pc monitor',
    '⌨️|keyboard|teclado|keyboard type',
    '🖱️|computer mouse|mouse|mouse',
    '💾|floppy disk|disquete|save salvar disk',
    '📷|camera|câmera|photo foto',
    '📸|camera with flash|câmera com flash|photo foto',
    '🎥|movie camera|câmera de cinema|video film',
    '📺|television|televisao|tv',
    '🎙️|studio microphone|microfone de estúdio|podcast',
    '☎️|telephone|telefone|phone call ligar',
    '📞|telephone receiver|fone|phone call',
    '🔋|battery|bateria|power energia',
    '🔌|electric plug|tomada|plug power',
    '💰|money bag|saco de dinheiro|money dinheiro rich rico',
    '💵|dollar banknote|nota de dólar|money dinheiro cash',
    '💳|credit card|cartão de crédito|payment pagamento card', // language-gate: allow
    '💎|gem stone|diamante|diamond gem premium',
    '⚖️|balance scale|balança|law lei justice justica',
    '🔧|wrench|chave inglesa|tool ferramenta fix',
    '🔨|hammer|martelo|tool ferramenta build',
    '🛠️|hammer and wrench|martelo e chave|tools ferramentas build',
    '⚙️|gear|engrenagem|settings config configuracao',
    '🧲|magnet|ímã|magnet', // language-gate: allow
    '🧪|test tube|tubo de ensaio|test teste lab experiment experimento',
    '🧬|dna|dna|biology biologia genetics',
    '🔬|microscope|microscópio|science ciencia',
    '🔭|telescope|telescópio|astronomy astronomia',
    '📡|satellite antenna|antena parabólica|signal sinal',
    '💊|pill|comprimido|medicine remedio',
    '🩺|stethoscope|estetoscópio|doctor medico health',
    '🔑|key|chave|key password senha',
    '🔒|locked|cadeado fechado|lock secure seguranca',
    '🔔|bell|sino|notification notificacao',
    '📣|megaphone|megafone|announce anunciar',
    '📢|loudspeaker|alto-falante|announce',
    '📧|e-mail|e-mail|email mail',
    '✉️|envelope|envelope|mail carta',
    '📦|package|pacote|box caixa delivery release',
    '🏷️|label|etiqueta|tag',
    '📌|pushpin|alfinete|pin fixar',
    '📍|round pushpin|alfinete redondo|location local',
    '📎|paperclip|clipe|attachment anexo',
    '✂️|scissors|tesoura|cut cortar',
    '📏|straight ruler|régua|measure medir',
    '🗂️|card index dividers|divisórias|files arquivos',
    '📁|file folder|pasta|folder',
    '📂|open file folder|pasta aberta|folder',
    '📅|calendar|calendário|date data schedule',
    '📆|tear-off calendar|calendário de mesa|date data',
    '📊|bar chart|gráfico de barras|chart report relatorio analytics',
    '📈|chart increasing|gráfico em alta|growth crescimento up',
    '📉|chart decreasing|gráfico em queda|decline queda down',
    '📋|clipboard|prancheta|list lista checklist',
    '📝|memo|bloco de notas|note nota write escrever',
    '✏️|pencil|lápis|write escrever edit',
    '📚|books|livros|library biblioteca docs documentacao',
    '📖|open book|livro aberto|read ler docs',
    '📓|notebook|caderno|notes notas',
    '🔖|bookmark|marcador|bookmark',
    '🗑️|wastebasket|lixeira|trash delete lixo apagar',
    '🧹|broom|vassoura|clean limpar cleanup',
    '🧰|toolbox|caixa de ferramentas|tools ferramentas',
    '🛒|shopping cart|carrinho de compras|shop loja ecommerce',
    '⏰|alarm clock|despertador|time tempo alarm',
    '⏱️|stopwatch|cronômetro|timer time tempo',
    '⏳|hourglass not done|ampulheta|wait esperar',
    '⌛|hourglass done|ampulheta vazia|time tempo',
    '🔍|magnifying glass tilted left|lupa|search buscar',
    '🔎|magnifying glass tilted right|lupa inclinada|search buscar zoom',
  ],
  symbols: [
    '❤️|red heart|coração vermelho|love amor heart', // language-gate: allow
    '🧡|orange heart|coração laranja|love amor', // language-gate: allow
    '💛|yellow heart|coração amarelo|love amor', // language-gate: allow
    '💚|green heart|coração verde|love amor', // language-gate: allow
    '💙|blue heart|coração azul|love amor', // language-gate: allow
    '💜|purple heart|coração roxo|love amor', // language-gate: allow
    '🖤|black heart|coração preto|love amor', // language-gate: allow
    '💔|broken heart|coração partido|heartbreak', // language-gate: allow
    '💯|hundred points|cem pontos|100 perfect perfeito score',
    '💢|anger symbol|símbolo de raiva|angry raiva',
    '💥|collision|colisão|boom bang explosao', // language-gate: allow
    '💫|dizzy|tontura|star estrela',
    '💦|sweat droplets|gotas de suor|water agua',
    '💨|dashing away|correndo|fast speed rapido vento',
    '💬|speech balloon|balão de fala|chat comment comentario message mensagem', // language-gate: allow
    '💭|thought balloon|balão de pensamento|thought pensamento idea', // language-gate: allow
    '⭐|star|estrela|favorite favorito',
    '🌟|glowing star|estrela brilhante|shine brilho',
    '✨|sparkles|brilhos|new novo magic magia',
    '⚡|high voltage|raio|lightning energia fast rapido',
    '🔥|fire|fogo|hot popular lit',
    '✅|check mark button|marca de verificação|done pronto ok yes concluido', // language-gate: allow
    '❌|cross mark|x vermelho|no nao wrong errado',
    '❎|cross mark button|botão x|no nao', // language-gate: allow
    '⭕|hollow red circle|círculo vermelho|circle circulo',
    '⚠️|warning|aviso|alert alerta caution cuidado',
    '🚫|prohibited|proibido|no forbidden',
    '⛔|no entry|entrada proibida|stop pare',
    '❗|red exclamation mark|exclamação|important importante', // language-gate: allow
    '❓|red question mark|interrogação|question pergunta', // language-gate: allow
    '‼️|double exclamation mark|dupla exclamação|important', // language-gate: allow
    '➕|plus|mais|add adicionar',
    '➖|minus|menos|remove remover',
    '➗|divide|dividir|math',
    '✖️|multiply|multiplicar|math close fechar',
    '✔️|check mark|marca de verificação|ok done pronto', // language-gate: allow
    '♻️|recycling symbol|reciclagem|recycle reciclar',
    '🔴|red circle|círculo vermelho|red vermelho',
    '🟠|orange circle|círculo laranja|orange laranja',
    '🟡|yellow circle|círculo amarelo|yellow amarelo',
    '🟢|green circle|círculo verde|green verde',
    '🔵|blue circle|círculo azul|blue azul',
    '🟣|purple circle|círculo roxo|purple roxo',
    '🔺|red triangle pointed up|triângulo vermelho para cima|up cima',
    '🔻|red triangle pointed down|triângulo vermelho para baixo|down baixo',
    '▶️|play button|botão play|start iniciar', // language-gate: allow
    '⏸️|pause button|botão pausar|pause pausa', // language-gate: allow
    '⏹️|stop button|botão parar|stop', // language-gate: allow
    '🔄|counterclockwise arrows button|setas em círculo|refresh atualizar sync',
    '⬆️|up arrow|seta para cima|up cima',
    '⬇️|down arrow|seta para baixo|down baixo',
    '⬅️|left arrow|seta para noite à noite esquerda|left esquerda',
    '➡️|right arrow|seta para noite à noite direita|right direita',
    '🆕|new button|botão novo|new novo', // language-gate: allow
  ],
  flags: [
    '🏁|chequered flag|bandeira quadriculada|finish race fim corrida',
    '🚩|triangular flag|bandeira triangular|flag marker',
    '🏳️|white flag|bandeira branca|surrender rendicao',
    '🏳️‍🌈|rainbow flag|bandeira arco-íris|pride orgulho',
    '🏴‍☠️|pirate flag|bandeira pirata|pirate pirata',
    '🇧🇷|flag: Brazil|bandeira do brasil|brazil brasil',
    '🇵🇹|flag: Portugal|bandeira de portugal|portugal',
    '🇺🇸|flag: United States|bandeira dos estados unidos|usa eua america',
    '🇬🇧|flag: United Kingdom|bandeira do reino unido|uk england inglaterra',
    '🇪🇺|flag: European Union|bandeira da União europeia|europe europa eu', // language-gate: allow
    '🇨🇦|flag: Canada|bandeira do Canadá|canada',
    '🇯🇵|flag: Japan|bandeira do Japão|japan japao', // language-gate: allow
  ],
};

/** `😀|grinning face|rosto sorrindo|smile happy` -> its parts. */
export function parseEmoji(line: string): Emoji {
  const [char, en, pt, words] = line.split('|') as [string, string, string, string];
  return { char, en, pt, haystack: normalizeText(`${en} ${pt} ${words}`) };
}

let catalog: readonly EmojiCategory[] | undefined;
let byChar: ReadonlyMap<string, Emoji> | undefined;

/** The categories in display order, parsed on first use so the plugin does not pay for them at startup. */
export function categories(): readonly EmojiCategory[] {
  catalog ??= CATEGORY_IDS.map((id) => ({ id, emojis: RAW[id].map(parseEmoji) }));
  return catalog;
}

/** The emoji with this exact character sequence, if the set has it. */
export function findEmoji(char: string): Emoji | undefined {
  byChar ??= new Map(categories().flatMap((c) => c.emojis.map((e) => [e.char, e] as const)));
  return byChar.get(char);
}

/** The name to show: Portuguese when the interface is, English otherwise. */
export function emojiName(emoji: Emoji): string {
  return getLocale() === 'pt' ? emoji.pt : emoji.en;
}

/**
 * Emojis that match every word of `query` (ignoring case and accents, in either language), in the set's order, with
 * the ones whose own name has a word starting like the first query word first.
 */
export function searchEmojis(query: string): Emoji[] {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const first = ` ${words[0]}`;
  const hits: { emoji: Emoji; own: number }[] = [];
  for (const { emojis } of categories()) {
    for (const emoji of emojis) {
      if (!words.every((w) => emoji.haystack.includes(w))) continue;
      const names = ` ${normalizeText(emoji.en)} ${normalizeText(emoji.pt)}`;
      hits.push({ emoji, own: names.includes(first) ? 0 : 1 });
    }
  }
  return hits.sort((a, b) => a.own - b.own).map((h) => h.emoji);
}
