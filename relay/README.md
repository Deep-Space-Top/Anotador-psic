# Relay de sincronização

Servidor pequeno que passa os dados **cifrados** de um aparelho para o outro.
Ele guarda só envelopes `{ id, hlc, iv, ct }`: não tem a chave do cofre e não consegue ler nenhum dado.

**O jeito recomendado não precisa deste diretório:** publicando o app na Cloudflare (veja o README principal), a sincronização já vem junto, em `/api`. O código aqui serve para quem prefere hospedar o próprio servidor.

- `nucleo.mjs`: rotas, validação e autenticação, com APIs padrão da web. É o mesmo código que roda no Worker (`worker/index.ts`).
- `server.mjs`: servidor Node sem dependências, que guarda um arquivo JSON por cofre.

No app, em **Sincronização → Trocar ou desligar o servidor**, informe o endereço do relay.

## Rodar

```bash
PORT=8787 DADOS=./dados-relay node relay/server.mjs
```

| Variável | Padrão | Para quê |
| --- | --- | --- |
| `PORT` | `8787` | Porta HTTP |
| `DADOS` | `./dados-relay` | Pasta onde fica um arquivo `.json` por cofre |
| `ORIGEM` | `*` | Valor de `Access-Control-Allow-Origin`. Coloque o endereço do app para restringir |

O relay precisa ficar atrás de **HTTPS** (o app no navegador não aceita falar com `http://` a partir de um site `https://`).

## Docker

```bash
docker build -t anotador-relay relay/
docker run -d --name anotador-relay -p 8787:8787 -v anotador-dados:/dados --restart unless-stopped anotador-relay
```

Coloque um proxy com HTTPS na frente (Caddy faz isso sozinho):

```
relay.seudominio.com.br {
  reverse_proxy localhost:8787
}
```

## Fly.io (região São Paulo)

```bash
cd relay
fly launch --no-deploy --name anotador-relay --region gru
fly volumes create dados --region gru --size 1
# em fly.toml: [mounts] source = "dados", destination = "/dados"
fly deploy
```

## API

Todas as rotas também respondem com o prefixo `/api` (é onde ficam no Worker).

- `GET /saude` responde `{ "ok": true, "servico": "anotador-relay", "versao": 1 }`. O app usa o campo `servico` para achar o relay sozinho.
- `POST /v1/cofres/:cofreId/envelopes` com `Authorization: Bearer <token>` e corpo `{ "envelopes": [...] }`. O primeiro envio registra o token do cofre; os seguintes precisam do mesmo token. Para cada `id`, fica a versão com `hlc` maior.
- `GET /v1/cofres/:cofreId/envelopes?desde=<cursor>` devolve `{ envelopes, cursor, maisDados }`, em páginas de 300.

`cofreId` e `token` são derivados da chave do cofre por HKDF no aparelho. O relay guarda só o SHA-256 do token.

## Limites conhecidos

- Sem limite de taxa por IP: se o relay ficar exposto publicamente, coloque um limite no proxy.
- Um arquivo JSON por cofre, regravado a cada envio: suficiente para um consultório, não para milhares de usuários.
