# Anotador

Prontuário de psicologia que funciona offline, guarda tudo **cifrado no próprio aparelho** e liga as anotações de sessão a três linhas do tempo da paciente: **ciclo menstrual**, **humor** (incluindo oscilações do espectro bipolar) e **sono/rotina**.

O mesmo código roda como app instalável no navegador (Android, Chromebook, qualquer Chrome ou Edge) e como programa de **Windows, macOS e Linux** (Tauri). Os aparelhos se sincronizam depois de um pareamento por QR code.

> Estado: esqueleto funcional da fase 1. Dá para usar e testar; ainda falta uso real em consultório antes de confiar dados de pacientes a ele.

![Aba Ciclo e humor com a paciente de exemplo](docs/img/ciclo-e-humor.png)

## O que já funciona

- **Prontuário:** ficha (nome social, pronomes, contato de emergência, demanda, objetivos), medicações com histórico de doses, alergias, alertas fixados, evolução por sessão, registro restrito separado, encerramento.
- **Ciclo menstrual:** fase atual estimada com grau de confiança, previsão da próxima menstruação, faixa do ciclo, situação reprodutiva (contracepção hormonal, gestação, pós-parto, perimenopausa, menopausa).
- **Humor e sono:** registro diário no formato do NIMH Life Chart (elevado, deprimido, irritabilidade, ansiedade de 0 a 3, energia, sono, adesão, álcool e drogas) e gráfico com a fase do ciclo por baixo. Mudanças de dose aparecem marcadas.
- **Sinais para avaliar:** padrão pré-menstrual adaptado do C-PASS, sequências hipomaníacas/maníacas/depressivas, dias mistos, possível ciclagem rápida, queda de sono, falha de adesão. São padrões nos registros, nunca diagnósticos.
- **Cofre cifrado:** AES-GCM 256 com a WebCrypto; a chave fica embrulhada pela senha de cada aparelho (PBKDF2, 600 mil iterações). Bloqueio após 10 min sem toque nem tecla, ou 10 min em segundo plano. Senha nova com pelo menos 12 caracteres (uma frase de 4 ou mais palavras serve).
- **Sincronização:** pareamento por QR code lido pela câmera dentro do próprio app. A sincronização mora no mesmo endereço do app (Cloudflare, plano gratuito) e só vê dados cifrados; ninguém precisa montar servidor. Backup cifrado em arquivo como alternativa sem internet.
- **Gráficos:** linha do tempo, calendário do mês, sono × humor, média por fase e duração dos ciclos, com a fase prevista nos próximos dias.
- **Celular:** instala como app no Android, no Chromebook e no iPhone/iPad (pela Tela de Início do Safari).
- **Paciente de exemplo** fictícia, para conhecer os gráficos sem digitar dados reais.
- **Diário da paciente:** a paciente registra humor, sono, menstruação e sintomas do ciclo no próprio celular, todo dia, e os registros chegam ao prontuário cifrados. Ela não vê nada do prontuário. Ver [docs/DIARIO.md](docs/DIARIO.md).

O desenho completo (referências, ciclos clínicos e evidências, algoritmos, modelo de dados, LGPD e CFP) está em [docs/PROJETO.md](docs/PROJETO.md).

## Instalar

Antes de tudo, publique o app uma vez (seção [Publicar o app com sincronização](#publicar-o-app-com-sincronização-cloudflare-grátis), abaixo). Depois disso, em qualquer aparelho o caminho mais simples é abrir o endereço publicado e instalar pelo navegador. Os instaladores de desktop são opcionais.

### iPhone e iPad

1. Abra o endereço do app no **Safari**.
2. Toque em **Compartilhar** (quadrado com seta para cima). No iOS 26 ele fica dentro do menu **•••**, ao lado do endereço.
3. Toque em **Adicionar à Tela de Início** e deixe ligado **Abrir como app web**.
4. Use o Anotador sempre pelo ícone da Tela de Início. O Safari e o app instalado guardam os dados separados, e o Safari pode apagar dados de sites pouco usados.

### Android e Chromebook

1. Abra o endereço do app no Chrome.
2. Toque em **Instalar app** (menu ⋮ ou ícone na barra de endereço).
3. O app fica na tela inicial e abre sem internet.

### Linux

Escolha um dos três caminhos, do mais fácil para o mais trabalhoso.

**A. Pelo navegador (recomendado).** Abra o endereço do app no Chrome ou no Chromium e clique no ícone de instalar, no fim da barra de endereço (ou menu ⋮ → **Instalar Anotador**). O app abre em janela própria e aparece no menu de aplicativos, como os outros programas.

**B. Instalador.** Baixe os instaladores de Linux (veja [Gerar instaladores](#gerar-instaladores-windows-linux-macos)) e, no terminal, dentro da pasta onde eles estão:

```bash
# Ubuntu, Debian, Mint, Pop!_OS
sudo apt install ./Anotador_*_amd64.deb

# Fedora
sudo dnf install ./Anotador-*.x86_64.rpm

# Qualquer distribuição, sem instalar nada
chmod +x Anotador_*_amd64.AppImage
./Anotador_*_amd64.AppImage
```

Se o AppImage não abrir no Ubuntu 22.04 ou mais novo, instale a FUSE 2: `sudo apt install libfuse2` (no 24.04 o pacote se chama `libfuse2t64`).

**C. Direto do código, sem publicar nada.** Só para quem ainda não publicou o app. Precisa do Node 22 ([nodejs.org](https://nodejs.org/pt/download), opção Linux) e da CLI do GitHub (`gh`), porque o repositório é privado:

```bash
gh auth login
gh repo clone Deep-Space-Top/anotador-psic
cd anotador-psic
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

Abra http://127.0.0.1:4173 no Chrome ou no Chromium e instale como no caminho A. Use `npm run preview`, e não `npm run dev`, porque o modo offline só funciona no build. Para parar, use Ctrl+C. Para atualizar: `git pull && npm ci && npm run build`. Nesse modo não há sincronização com o celular.

### Windows e macOS

Baixe o instalador (veja [Gerar instaladores](#gerar-instaladores-windows-linux-macos)): no Windows, o `.msi` ou o `-setup.exe`; no macOS, o `.dmg`. Os instaladores ainda não têm assinatura de código: na primeira abertura, o Windows mostra o aviso do SmartScreen ("Mais informações" → "Executar assim mesmo") e o macOS bloqueia a abertura: vá em **Ajustes do Sistema → Privacidade e Segurança** e clique em **Abrir Mesmo Assim**.

### Gerar instaladores (Windows, Linux, macOS)

Cada geração gasta minutos do GitHub Actions. Gere só quando houver uma versão nova.

- **Versão publicada:** crie uma tag (`git tag v0.1.0 && git push --tags`). O GitHub Actions gera os instaladores de Windows, Linux e macOS num rascunho em *Releases*. Publique o rascunho e baixe o arquivo do seu sistema.
- **Teste rápido:** aba *Actions* → *Desktop* → *Run workflow*. Ao terminar, os instaladores ficam em *Artifacts* (`instaladores-windows-latest` e `instaladores-ubuntu-latest`). O macOS só entra marcando a opção dele, que gasta bem mais minutos.

## Sincronizar celular e computador

1. Abra o app pelo endereço publicado e crie o cofre. A sincronização liga sozinha: o app acha o servidor no próprio endereço.
2. Em **Sincronização**, digite a senha e toque em **Mostrar QR code**.
3. No outro aparelho, abra o app, toque em **Parear com outro aparelho** e depois em **Ler QR code com a câmera**. Crie a senha desse aparelho e pronto: os dados descem cifrados.

No iPhone, faça o passo 3 **dentro do app instalado na Tela de Início**, não pela câmera do sistema: o Safari e o app instalado guardam os dados separados, e o QR lido pela câmera do sistema abriria o Safari.

Dali em diante cada aparelho sincroniza sozinho ao abrir, alguns segundos depois de cada alteração e a cada minuto. Sem internet, use **Baixar backup** num aparelho e **Importar backup deste cofre** no outro.

<img src="docs/img/celular.png" alt="App no celular" width="300">

## Convidar a paciente para o diário

1. Na paciente, aba **Ciclo e humor**, toque em **Convidar** na faixa **Diário da paciente**, no topo. Escolha o que a pessoa vai registrar, confirme a idade e que explicou o termo, e toque em **Gerar convite**. Precisa da sincronização ligada (o diário usa o mesmo servidor).
2. A pessoa lê o QR code com a câmera do celular, ou abre o link que você mandou (**Copiar link** ou **Compartilhar…**, que abre o menu de compartilhar do celular quando existe). Quem tiver o link consegue escrever no diário: mande só para ela. Depois que ela aceita o termo, o QR e o link somem da tela; **Gerenciar** › **Mostrar QR de novo** traz de volta.
3. No celular, o app (`<endereço do app>/diario/`) mostra o termo, pede um PIN opcional (6 a 8 números) e ensina a pôr na tela inicial e a criar um lembrete diário no calendário.
4. O que ela registra aparece na faixa do diário, no **Registro do dia** (só para leitura), nos gráficos e nos sinais. Os dias com sangramento viram registros de menstruação sozinhos.

No iPhone vale a mesma regra do pareamento: se o diário instalado na Tela de Início abrir vazio, ela lê o QR code ou cola o link dentro dele. **Gerenciar** › **Encerrar convite** para o envio na hora; os dias já recebidos ficam no prontuário.

## Publicar o app com sincronização (Cloudflare, grátis)

Um único Worker da Cloudflare entrega o app e guarda os dados cifrados para a sincronização, no mesmo endereço. O servidor nunca recebe a chave do cofre. Cada cofre fica num Durable Object com SQLite próprio.

1. Crie uma conta gratuita em [dash.cloudflare.com](https://dash.cloudflare.com/sign-up).
2. No painel, vá em **Workers & Pages** → **Create application** → **GitHub**, autorize o acesso a este repositório e escolha-o.
3. Dê ao projeto o nome **anotador** (precisa ser igual ao `name` do `wrangler.jsonc`) e clique em **Save and Deploy**. Não precisa preencher comando de build: o `wrangler.jsonc` já diz para rodar `npm run build`.
4. O endereço fica parecido com `https://anotador.<sua-conta>.workers.dev`. É ele que você abre no celular e no computador.

A cada push na `main` a Cloudflare publica de novo sozinha, usando os minutos de build da Cloudflare (não os do GitHub Actions).

O plano gratuito permite 100 mil requisições por dia ao servidor de sincronização, folga para vários consultórios (arquivos do app não contam). Se um dia precisar, o mesmo servidor existe em Node para hospedar por conta própria: veja [relay/README.md](relay/README.md).

**Programa de desktop achando o servidor sozinho:** em *Settings → Secrets and variables → Actions → Variables* do GitHub, crie `ENDERECO_APP` com o endereço do app. Os próximos instaladores já saem configurados. Sem isso, o programa pega o servidor do QR code no pareamento, ou você digita o endereço em Sincronização.

## Desenvolvimento

```bash
npm install
npm run dev          # app em http://localhost:5173
npm test             # testes: ciclo, sinais, gráficos, criptografia, cofre, sincronização, relay
npm run site:dev     # app + sincronização como na Cloudflare, em http://localhost:8787
npm run typecheck
npm run build        # PWA em dist/
npm run relay        # relay em Node na porta 8787 (o npm run dev manda /api para ele)
npm run desktop:dev  # programa de desktop (precisa do Rust e, no Linux, do WebKitGTK)
```

| Pasta | Conteúdo |
| --- | --- |
| `src/domain` | Regras clínicas puras: fase do ciclo, análise pré-menstrual, sinais de humor, sono e adesão |
| `src/cofre` | Criptografia, relógio lógico híbrido, armazenamento IndexedDB, cofre |
| `src/sync` | Cliente do relay, rodada de sincronização, link de pareamento |
| `src/ui` | Telas em React e gráficos em SVG |
| `relay` | Núcleo do servidor de sincronização (comum ao Worker e ao Node) e versão em Node com Dockerfile |
| `worker` | Worker da Cloudflare: entrega o app e a sincronização em `/api` (Durable Objects) |
| `src-tauri` | Empacotamento de desktop (Tauri 2) |

## Privacidade

- Nenhum dado sai do aparelho sem cifra. O relay e o site nunca recebem a chave do cofre.
- O QR code de pareamento leva a chave: ele só aparece depois da senha e some em 2 minutos.
- Não há recuperação de senha por desenho. Mantenha um segundo aparelho pareado ou backups.
- Em **Sincronização → Apagar os dados do servidor**, a cópia cifrada do cofre sai do servidor. Os aparelhos continuam com os dados, e a sincronização é desligada naquele aparelho; desligue também nos outros, senão eles voltam a enviar.
- O servidor de sincronização precisa de endereço `https://`. Endereço `http://` só é aceito no próprio computador (`localhost`, `127.0.0.1`), para desenvolvimento.
- O CFP exige guardar o prontuário por pelo menos 5 anos; encerrar uma paciente não apaga nada.

Este software organiza registros clínicos e não substitui avaliação profissional, orientação jurídica nem do CRP.

## Licença

Copyright © 2026 Deep-Space-Top e colaboradores.

O Anotador é software livre, distribuído nos termos da [GNU Affero General Public License, versão 3](https://www.gnu.org/licenses/agpl-3.0.html) ou, a seu critério, qualquer versão posterior (`SPDX-License-Identifier: AGPL-3.0-or-later`). Você pode usar, estudar, modificar e redistribuir. Quem oferecer uma versão modificada pela internet precisa disponibilizar o código dessa versão a quem a usa (seção 13): o app mostra o link do código no rodapé e na tela Sobre.

O programa vem **sem nenhuma garantia**, nem mesmo a de comercialização ou de adequação a uma finalidade específica. O texto completo da licença está no arquivo [`LICENSE`](LICENSE).
