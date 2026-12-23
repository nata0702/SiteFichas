# Fichas do RPG de Natal

## Publicar
Suba o conteúdo desta pasta na raiz do repositório SiteFichas. Na Cloudflare, deixe o Root directory vazio (/).

## Senhas
Admin: a senha que você escolheu. No código fica só o hash.
Se existir o secret `ADMIN_SENHA` no painel da Cloudflare, ele vale no lugar.
Jogadores: a senha que o admin define ao criar cada personagem.

## Regras
Seis atributos começam em d6. O jogador tem 6 pontos; cada ponto sobe um dado (d6, d8, d10, d12).
Para mudar a quantidade de pontos: `PONTOS` em src/index.js.

## Atributos
Força, Agilidade, Vigor, Carisma, Coragem e Intelecto (todos começam em d6).
Fichas criadas antes do Intelecto ganham Intelecto em d6 e passam a ter 6 pontos (o ponto a mais fica livre para o jogador, se a ficha não estiver finalizada).

## Abas da ficha
Aparência (inclui o corpo: baixo, médio ou alto; o boneco fica com as pernas mais curtas ou mais longas), Atributos, Inventário (sub-abas Itens e Ataques) e História (história e personalidade).

## Imagens de inspiração
Na aba Aparência, "Enviar imagem" guarda até 8 imagens de como o personagem é (o navegador diminui a imagem antes de enviar, para caber no banco).
Elas aparecem no quadro do personagem: as setas ‹ › alternam entre o boneco e as imagens. Clicar numa miniatura também mostra ela no quadro.
Salvam na hora (não precisa "Salvar ficha"). Ficha finalizada: o jogador só vê; o mestre continua podendo enviar e apagar.
Vale para jogadores, NPCs e monstros. Duplicar um NPC/monstro copia as imagens. Para mudar o limite: `MAX_IMAGENS` em src/index.js e public/index.html.

## Ataques
No Inventário, sub-aba Ataques. Todo personagem começa com o Soco (1d4). Dá pra criar, editar e remover ataques (nome + dano, ex.: 1d4, 1d6+2) e rolar o dano.

## Crítico
Quando os dados de dano tiram o máximo (4 no 1d4, 6 e 6 no 2d6), é crítico. Cada ataque escolhe o que o crítico faz:
- Mais dados do mesmo tipo (quantos: você escolhe). O Soco começa com +1 dado.
- Somar um valor fixo (ex.: +10).
- Rolar de novo e somar (se tirar o máximo outra vez, rola de novo; até 10 vezes).
- Somar o dano máximo.
- Dobrar o dano.
- Sem crítico.
Dano fixo (só um número, sem dado) não tem crítico. Ataques antigos ficam com "+1 dado".

## Vida, Sanidade e Carga
Vida máxima = 6 + 2 x dado de Vigor.
Sanidade máxima = 6 + 2 x dado de Coragem.
Carga máxima = 5 kg x dado de Força. Cada item do inventário tem nome, quantidade e peso por unidade (kg). Passou do limite, a barra fica vermelha e aparece "Sobrecarregado".
(Ex.: tudo d6 dá Vida 18, Sanidade 18 e Carga 30 kg.)
Para mudar as contas: `BASE_VIDA`, `BASE_SAN`, `maxVida` e `maxSan` em src/index.js **e** a mesma conta no começo do script de public/index.html. A carga (`KG_POR_FORCA`) só existe em public/index.html.
Só o mestre mexe na vida/sanidade atual (botões - e + ao abrir a ficha do personagem).

## Finalizar ficha
Quando o jogador clica em "Finalizar ficha" (e confirma), a ficha trava: ao entrar com a senha ele só vê uma aba "Ficha", sem editar nada.
O servidor também recusa qualquer alteração. O mestre pode abrir a ficha e clicar em "Reabrir ficha" para liberar de novo.

## Painel do mestre
Abas: Jogadores, NPCs, Monstros, Batalha e Notas.
- **NPCs e monstros**: o mestre cria só com o nome (não têm senha; os jogadores não veem). Têm a mesma ficha (aparência, atributos, inventário, ataques).
  Para monstros a última aba vira "Descrição" (descrição + habilidades/fraquezas) e não há sanidade.
  "Duplicar" copia a ficha inteira. Na aparência há peles de monstro (verde, cinza, vermelha, pálida), presas e pontos de costura.
- **Vida extra**: na aba Atributos o mestre soma ou tira vida máxima de qualquer ficha (de -20 a +500). Bom para chefes.
- **Batalha** (passo a passo, mostrado no topo da aba):
  1. *Quem luta?* "Pôr todos os jogadores" e/ou escolha NPCs e monstros (monstros podem entrar várias vezes: Goblin, Goblin 2...).
  2. *Rolar iniciativa*: rola o dado de Agilidade de cada um e ordena (dá para editar o número na mão).
  3. *Turnos*: um quadro em destaque mostra de quem é a vez. Escolha o alvo e clique no ataque: o dano é rolado e já tirado da vida do alvo. Dá também para rolar testes. "Terminar a vez" passa para o próximo e conta as rodadas (pula NPC/monstro caído).
  Na lista, cada um tem barras de vida/sanidade, "Mexer na vida" (tirar/curar à mão) e uma condição (envenenado, com medo...).
  A vida dos jogadores muda na ficha deles na hora. Cada cópia de NPC/monstro tem a vida própria, só da batalha.
  Tudo vai para o Registro. A batalha fica salva no servidor. "Encerrar batalha" limpa tudo; os jogadores mantêm o que perderam.
- **O que o jogador vê**: se está na batalha, aparece um quadro no topo da ficha com a ordem de quem age, de quem é a vez e como cada um está ("inteiro", "ferido", "caído"; sem números dos inimigos).
  Quando chega a vez dele o quadro brilha e toca um som ("É a sua vez!"). A vida e a sanidade se atualizam sozinhas (a página pergunta ao servidor a cada 4 segundos).
- **Rolador de dados** livre (1d20, 2d6+3...) nas abas de fichas e na batalha.
- **Notas**: bloco de anotações só do mestre, salvo sozinho no servidor.

## Sons
Sons curtos nos botões, nas rolagens, ao salvar/finalizar e quando vida ou sanidade mudam. São gerados no navegador (sem arquivos de áudio).
O botão "Som" no canto da tela liga e desliga, e o navegador lembra a escolha.

## Cenário (só enfeite)
Entrada: só "Natal" com um pisca-pisca pendurado em cima, fundo escuro e vários olhinhos que aparecem, piscam e somem.
Dentro do site: paisagem pintada no navegador (céu nublado, lua encoberta, várias camadas de pinheiros com neve e névoa entre elas,
árvore seca, cabana com a janela acesa e um vulto de chifres que de vez em quando abre os olhos), neve caindo e pisca-pisca no topo.
Títulos com sangue escorrendo e gelo pendurado nos painéis.
Tudo fica no começo do script de public/index.html (parte "CENÁRIO" e "paisagem do fundo") e no CSS marcado como "CENÁRIO". Quem pede menos movimento no sistema vê tudo parado.

## Ficha: personagem do lado
No computador a ficha tem duas colunas: o personagem (ou a imagem de inspiração) fica fixo na esquerda enquanto você mexe nas opções.
No celular ele fica preso no topo da tela, menor. Não há mais a caixa escura em volta dele, só a sombra no chão.
