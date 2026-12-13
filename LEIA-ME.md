# Fichas do RPG de Natal

## Publicar
Suba o conteúdo desta pasta na raiz do repositório SiteFichas. Na Cloudflare, deixe o Root directory vazio (/).

## Senhas
Admin: a senha que você escolheu. No código fica só o hash.
Se existir o secret `ADMIN_SENHA` no painel da Cloudflare, ele vale no lugar.
Jogadores: a senha que o admin define ao criar cada personagem.

## Regras
Cinco atributos começam em d6. O jogador tem 4 pontos, cada ponto sobe um dado (d6, d8, d10, d12).
Para mudar a quantidade de pontos: `PONTOS` em src/index.js.
