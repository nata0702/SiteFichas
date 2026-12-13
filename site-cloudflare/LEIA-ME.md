# Fichas do RPG de Natal

## Publicar
Apague o conteúdo antigo do repositório e suba a pasta `site-cloudflare` inteira (é o build root).

## Senhas
Admin: a senha que você escolheu. No código fica só o hash.
Se existir o secret `ADMIN_SENHA` no painel da Cloudflare, ele vale no lugar.
Jogadores: a senha que o admin define ao criar cada personagem.

## Regras
Cinco atributos começam em d6. O jogador tem 4 pontos; cada ponto sobe um dado (d6, d8, d10, d12).
Para mudar a quantidade de pontos: `PONTOS` em src/index.js.
