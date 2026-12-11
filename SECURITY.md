# Segurança

O Prontuário Livre guarda dados de saúde. Se você achou uma falha de segurança, **não abra uma issue pública**.

Avise em particular pela aba **Security** deste repositório → **Report a vulnerability**. Diga o que encontrou, como reproduzir e qual versão (ou commit) testou. Vamos responder pelo mesmo canal.

O que entra no escopo:
- a cifra dos dados no aparelho (`src/cofre/`);
- a sincronização e o pareamento (`src/sync/`, `relay/`, `worker/`);
- o diário da paciente (`src/diario/`, rotas `/v1/caixas`);
- arquivos exportados e o programa de desktop (`src-tauri/`).

Como os dados são protegidos e o que o servidor vê: seção **Proteção de dados e LGPD** do [README](README.md) e [docs/DIARIO.md](docs/DIARIO.md).
