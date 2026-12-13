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

## Abas da ficha
Aparência, Atributos e História (texto de história e personalidade).

## Vida e Sanidade
Vida máxima = 4 + dado de Força + dado de Agilidade.
Sanidade máxima = 4 + dado de Astúcia + dado de Coragem.
(Ex.: tudo d6 dá Vida 16 e Sanidade 16.) Carisma não entra na conta.
Para mudar a conta: `BASE_VIDA`, `BASE_SAN`, `maxVida` e `maxSan` em src/index.js **e** a mesma conta no começo do script de public/index.html.
Só o mestre mexe na vida/sanidade atual (botões - e + ao abrir a ficha do personagem).

## Finalizar ficha
Quando o jogador clica em "Finalizar ficha" (e confirma), a ficha trava: ao entrar com a senha ele só vê uma aba "Ficha", sem editar nada.
O servidor também recusa qualquer alteração. O mestre pode abrir a ficha e clicar em "Reabrir ficha" para liberar de novo.

## Sons
Sons curtos nos botões, nas rolagens, ao salvar/finalizar e quando vida ou sanidade mudam. São gerados no navegador (sem arquivos de áudio).
O botão "Som" no canto da tela liga e desliga, e o navegador lembra a escolha.
