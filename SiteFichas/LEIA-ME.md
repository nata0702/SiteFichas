# Fichas do RPG de Natal

## Publicar
Suba o conteúdo desta pasta na raiz do repositório SiteFichas. Na Cloudflare, deixe o Root directory vazio (/).

## Senhas
Admin: a senha que você escolheu. No código fica só o hash.
Se existir o secret `ADMIN_SENHA` no painel da Cloudflare, ele vale no lugar.
Jogadores: a senha que o admin define ao criar cada personagem.

## Regras
Cinco atributos começam em d6. O jogador tem 5 pontos; cada ponto sobe um dado (d6, d8, d10, d12).
Para mudar a quantidade de pontos: `PONTOS` em src/index.js.

## Atributos
Força, Agilidade, Vigor, Carisma e Coragem (todos começam em d6).

## Abas da ficha
Aparência (inclui o corpo: baixo, médio ou alto; o boneco fica com as pernas mais curtas ou mais longas), Atributos, Inventário (sub-abas Itens e Ataques) e História (história e personalidade).

## Ataques
No Inventário, sub-aba Ataques. Todo personagem começa com o Soco (1d4). Dá pra criar, editar e remover ataques (nome + dano, ex.: 1d4, 1d6+2) e rolar o dano.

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

## Sons
Sons curtos nos botões, nas rolagens, ao salvar/finalizar e quando vida ou sanidade mudam. São gerados no navegador (sem arquivos de áudio).
O botão "Som" no canto da tela liga e desliga, e o navegador lembra a escolha.
