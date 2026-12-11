# Anotador

**Prontuário de psicologia que funciona no próprio aparelho, com tudo cifrado, e que mostra as sessões junto do ciclo menstrual, do humor e do sono da paciente.**

Feito para psicólogas e psiquiatras que acompanham oscilações de humor ligadas ao ciclo (TPM, TDPM, espectro bipolar, perimenopausa). Você anota a sessão e o app desenha a linha do tempo: em que fase do ciclo a paciente estava, como andaram o humor e o sono, quando mudou a medicação. Ele aponta padrões para você avaliar. Não dá diagnóstico.

- **Funciona sem internet** e sem conta. Os dados ficam cifrados no seu aparelho.
- **Gratuito e livre** (licença AGPLv3).
- Roda no **iPhone, Android, Windows, Mac e Linux**.
- Opcional: usar em **mais de um aparelho** e convidar a paciente para um **diário no celular dela**.

> Estado: pronto para testar. Ainda não foi usado em consultório de verdade. Teste com a paciente de exemplo antes de colocar dados reais.

![Aba Ciclo e humor com a paciente de exemplo](docs/img/ciclo-e-humor.png)

## O que o app faz

- **Prontuário:** ficha com nome social e pronomes, contato de emergência, demanda e objetivos, medicações com histórico de dose, alergias, alertas fixados, evolução de cada sessão, registro restrito (só seu) e encerramento.
- **Para esta sessão:** ao abrir a paciente, um resumo com o risco da última sessão, o plano combinado, a próxima sessão e o que está pendente.
- **Ciclo menstrual:** fase estimada com o grau de confiança, previsão da próxima menstruação e situação reprodutiva (anticoncepcional hormonal, gestação, pós-parto, perimenopausa, menopausa).
- **Humor e sono:** registro diário no formato do NIMH Life Chart (elevação, depressão, irritabilidade e ansiedade de 0 a 3, sono, adesão, álcool) e gráficos com a fase do ciclo por baixo.
- **Sinais para avaliar:** padrão pré-menstrual (C-PASS adaptado), sequências de humor elevado ou deprimido, dias mistos, queda de sono, falhas de adesão. São padrões nos registros, nunca diagnósticos.
- **Escalas:** PHQ-9 e GAD-7, com aviso quando o item 9 pontua, e o resultado desenhado sobre o ciclo.
- **Agenda:** horários fixos, faltas, lembrete pelo WhatsApp e exportação para o calendário.
- **Pagamentos:** valor por sessão ou pacote, o que foi pago e o que falta, recibos e relatório para a Receita Saúde.
- **Documentos do CFP:** declaração, atestado, relatório, laudo, parecer e encaminhamento.
- **Diário da paciente (opcional):** a paciente registra humor, sono e ciclo no celular dela e os registros chegam cifrados ao prontuário. Ela não vê nada do prontuário.
- **Aparência e acessibilidade:** tamanho do texto, fonte mais legível, tema claro ou escuro, contraste alto e cores para daltonismo.
- **Paciente de exemplo:** uma paciente fictícia com 4 meses de registros, para conhecer o app sem digitar nada.

## Instalação

O Anotador é um site que se instala como app. Em todos os aparelhos o caminho é o mesmo: abrir o endereço do app no navegador e escolher **Instalar** ou **Adicionar à Tela de Início**. Não precisa de loja, conta nem pagamento.

**Qual endereço?** O de quem publicou o app (veja [Usar em mais de um aparelho](#usar-em-mais-de-um-aparelho-sincronização)). Para só experimentar no computador, sem publicar nada, use o passo a passo de [Testar no computador](#testar-no-computador-sem-publicar-nada).

### iPhone e iPad

1. Abra o endereço do app no **Safari**.
2. Toque em **Compartilhar** (o quadrado com a seta para cima). No iOS 26 ele fica no menu **•••**, ao lado do endereço.
3. Toque em **Adicionar à Tela de Início** e deixe ligado **Abrir como app web**.
4. Use sempre pelo ícone da Tela de Início. O Safari e o app instalado guardam os dados separados, e o Safari pode apagar dados de sites pouco usados.

### Android e Chromebook

1. Abra o endereço do app no **Chrome**.
2. Toque em **Instalar app** (no menu **⋮** ou no ícone da barra de endereço).
3. O app aparece na tela inicial e abre sem internet.

### Windows e Mac

**Pelo navegador (recomendado):** abra o endereço no **Chrome** ou no **Edge** e clique no ícone de instalar, no fim da barra de endereço (ou menu **⋮** → **Instalar Anotador**). No Mac, o Safari também instala: menu **Arquivo** → **Adicionar ao Dock**.

**Pelo instalador:** baixe o `.msi` (Windows) ou o `.dmg` (Mac) na página [Releases](https://github.com/Deep-Space-Top/Anotador-psic/releases), quando houver uma versão publicada. Os instaladores não têm assinatura de código, então na primeira vez:
- **Windows:** no aviso azul do SmartScreen, clique em **Mais informações** → **Executar assim mesmo**.
- **Mac:** abra **Ajustes do Sistema** → **Privacidade e Segurança** e clique em **Abrir Mesmo Assim**.

### Linux

**Pelo navegador (recomendado):** abra o endereço no Chrome ou no Chromium e clique no ícone de instalar, no fim da barra de endereço. O app ganha janela própria e aparece no menu de aplicativos.

**Pelo instalador**, baixado em [Releases](https://github.com/Deep-Space-Top/Anotador-psic/releases). No terminal, dentro da pasta dos arquivos:

```bash
# Ubuntu, Debian, Mint, Pop!_OS
sudo apt install ./Anotador_*_amd64.deb

# Fedora
sudo dnf install ./Anotador-*.x86_64.rpm

# Qualquer distribuição, sem instalar
chmod +x Anotador_*_amd64.AppImage
./Anotador_*_amd64.AppImage
```

Se o AppImage não abrir no Ubuntu 22.04 ou mais novo, instale a FUSE 2: `sudo apt install libfuse2` (no 24.04, `libfuse2t64`).

### Testar no computador sem publicar nada

Precisa do Node 22.12 ou mais novo e do git. O app abre em http://127.0.0.1:4173 e funciona só nesse computador.

```bash
# Arch / Manjaro
sudo pacman -S --needed git nodejs npm
# Ubuntu / Debian: instale o Node 22 pelo site nodejs.org (o do apt costuma ser antigo) e depois: sudo apt install git
# Fedora: sudo dnf install git nodejs npm

git clone https://github.com/Deep-Space-Top/Anotador-psic.git anotador
cd anotador
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

Crie uma senha e clique em **Criar paciente de exemplo**. Para parar, Ctrl+C. Para atualizar depois: `git pull && npm ci && npm run build` e abra de novo (se a tela não mudar, recarregue com Ctrl+Shift+R, porque o app guarda uma cópia para funcionar sem internet).

**Testar o diário da paciente no mesmo computador:** em dois terminais, na pasta `anotador`, rode `npm run relay` num e `npm run dev -- --host 127.0.0.1` no outro. Abra http://127.0.0.1:5173, crie o cofre, crie a paciente de exemplo e, na aba **Ciclo e humor**, use **Diário da paciente** → **Convidar** → **Copiar link**. Abra o link numa **janela anônima**: ela faz o papel do celular da paciente.

### Precisa pagar a Apple ou o Google?

Não. Instalado pelo navegador, o app funciona no iPhone e no Android sem loja. Publicar nas lojas seria opcional e pago: a Apple cobra US$ 99 por ano (Apple Developer Program) e o Google cobra US$ 25 uma vez (Google Play Console). Nada disso é necessário para usar.

<!-- Seção de telas: entra quando docs/img/resumo.png, agenda.png e pagamentos.png existirem.
## Telas

Com a paciente de exemplo (dados fictícios).

![Para esta sessão: risco, plano combinado e pendências ao abrir a paciente](docs/img/resumo.png)
![Agenda da semana com horários fixos e faltas](docs/img/agenda.png)
![Pagamentos: valor por sessão, pago e em aberto](docs/img/pagamentos.png)
-->

## Licença

Copyright © 2026 Deep-Space-Top e colaboradores.

O Anotador é **software livre**, nos termos da [GNU Affero General Public License, versão 3](https://www.gnu.org/licenses/agpl-3.0.html) ou, a seu critério, qualquer versão posterior (`SPDX-License-Identifier: AGPL-3.0-or-later`). O texto completo está no arquivo [`LICENSE`](LICENSE).

Em palavras simples:
- Você pode usar, estudar, copiar, modificar e redistribuir, de graça ou cobrando.
- Quem distribuir o app, modificado ou não, precisa entregar o código junto, sob a mesma licença.
- Quem oferecer uma versão modificada pela internet precisa disponibilizar o código dessa versão a quem a usa (seção 13). O app mostra o link do código no rodapé e na tela Sobre.
- O programa vem **sem nenhuma garantia**, nem mesmo a de comercialização ou de adequação a uma finalidade específica.

## Proteção de dados e LGPD

**Como seus dados ficam guardados**
- Tudo fica **cifrado no aparelho** (AES-GCM 256). A chave é protegida pela sua senha (PBKDF2, 600 mil iterações). Sem a senha, ninguém lê, nem quem pegar o aparelho ou o arquivo de backup.
- **Não existe recuperação de senha.** Use uma frase longa (o app pede 12 caracteres ou mais), mantenha um segundo aparelho pareado ou faça backups.
- O app tranca sozinho depois de 10 minutos sem uso.
- O backup é um arquivo cifrado com a mesma senha. Guarde-o num lugar seguro.
- **Arquivos que você exporta saem sem cifra:** relatórios, documentos, recibos, planilhas e o calendário. Trate-os como prontuário.

**O que o servidor de sincronização vê (só quando você usa mais de um aparelho ou o diário)**
- Vê blocos cifrados, o tamanho e o horário de cada um, o endereço IP de quem conecta e quantos aparelhos sincronizam.
- Não vê nomes, anotações, datas, diagnósticos nem a chave. A chave nunca sai dos seus aparelhos.

**LGPD, em linguagem simples (não é parecer jurídico)**
- Dados de saúde são **dados sensíveis**. Quem atende é a **controladora** desses dados.
- Se o servidor de sincronização fica na conta de outra pessoa, essa pessoa passa a tratar dados das suas pacientes (mesmo cifrados, há metadados como IP e horários). O jeito mais limpo é **cada profissional publicar o próprio servidor na própria conta** (passo a passo abaixo). Assim ninguém além da Cloudflare fica no meio.
- Ative a verificação em duas etapas na conta da Cloudflare e na do GitHub.
- O CFP exige guardar o prontuário por pelo menos 5 anos: encerrar uma paciente não apaga nada.
- Quando parar de usar a sincronização, use **Sincronização** → **Apagar os dados deste cofre no servidor**.
- Para dúvidas de enquadramento (contrato, transferência internacional), procure um advogado ou o seu CRP.

Este software organiza registros clínicos e não substitui avaliação profissional, orientação jurídica nem a do CRP.

## Usar em mais de um aparelho (sincronização)

**Quando você precisa disso:**
- para usar o app no **celular e no computador** com os mesmos dados; ou
- para usar o **diário da paciente**, que manda os registros dela para o seu prontuário.

Se você usa só um aparelho, pule esta parte. O app funciona sem servidor, e o backup em arquivo serve para levar os dados a outro aparelho.

Para sincronizar, os aparelhos precisam de um ponto de encontro na internet, chamado **relay**. Ele só guarda e repassa blocos cifrados: não tem a chave e não lê nada. Há três jeitos de ter um.

### Opção 1: Cloudflare, grátis (recomendado)

Um único serviço da Cloudflare entrega o app e o relay no mesmo endereço. Leva uns 15 minutos e não precisa saber programar. Faça na conta de quem atende (veja [LGPD](#proteção-de-dados-e-lgpd)).

1. **Crie uma conta no GitHub** em [github.com/signup](https://github.com/signup), se ainda não tiver.
2. **Faça uma cópia (fork) deste repositório** para a sua conta: no topo da página do projeto no GitHub, clique em **Fork** → **Create fork**.
3. **Crie uma conta gratuita na Cloudflare** em [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up) e ative a verificação em duas etapas. Na primeira vez, a Cloudflare pede para escolher um subdomínio `workers.dev`: ele vai fazer parte do endereço do app.
4. No painel da Cloudflare, vá em **Workers & Pages** → **Create** → **Import a repository** (ou **Connect to Git**), autorize o GitHub e escolha o seu fork.
5. Deixe o nome do projeto como **anotador** (precisa ser igual ao `name` do arquivo `wrangler.jsonc`). Não precisa preencher comando de build. Clique em **Deploy**.
6. Quando terminar, o endereço fica parecido com `https://anotador.<seu-subdominio>.workers.dev`. **Esse é o endereço do app:** abra no computador e no celular e instale como na [Instalação](#instalação).

Os nomes dos botões da Cloudflare mudam de vez em quando. Se não achar um deles, procure a opção de criar um Worker a partir de um repositório do GitHub.

**Atualizações:** quando sair uma versão nova, abra o seu fork no GitHub e clique em **Sync fork** → **Update branch**. A Cloudflare publica sozinha em seguida.

**Limites do plano grátis** (fonte: documentação da Cloudflare, consultada em 10/12/2026): 100 mil requisições por dia ao relay, 5 GB de armazenamento e 100 mil gravações por dia. Os arquivos do app não contam. Um consultório usa uma fração pequena disso. Se passar do limite, a sincronização para até o dia seguinte (00:00 UTC) e os dados continuam nos aparelhos.

**Recomendado:** no painel da Cloudflare, crie uma regra de limite de taxa (**Security** → **WAF** → **Rate limiting rules**) para o caminho `/api/`, se o seu plano tiver essa opção. Ela impede que alguém de fora gaste a sua cota.

**Programa de desktop achando o servidor sozinho:** no seu fork, em **Settings** → **Secrets and variables** → **Actions** → **Variables**, crie `ENDERECO_APP` com o endereço do app. Os próximos instaladores já saem configurados. Sem isso, o programa pega o endereço no pareamento.

### Opção 2: servidor próprio (Docker)

Para quem já tem um servidor (uma VPS ou um computador ligado o tempo todo) e um domínio. O relay em Node não precisa de banco de dados: guarda um arquivo cifrado por cofre.

O app e o relay precisam ficar **no mesmo endereço** (o app só conversa com o próprio endereço, por segurança), e o endereço precisa ter **HTTPS**. O [Caddy](https://caddyserver.com) resolve as duas coisas e tira o certificado sozinho:

```bash
git clone https://github.com/Deep-Space-Top/Anotador-psic.git anotador && cd anotador
npm ci && npm run build                      # gera o app em dist/
docker build -t anotador-relay relay/
docker run -d --name anotador-relay -p 127.0.0.1:8787:8787 \
  -e ORIGEM=https://anotador.seudominio.com.br \
  -v anotador-dados:/dados --restart unless-stopped anotador-relay
```

E no `Caddyfile`:

```
anotador.seudominio.com.br {
  handle /api/* {
    reverse_proxy 127.0.0.1:8787
  }
  handle {
    root * /caminho/para/anotador/dist
    try_files {path} {path}/index.html /index.html
    file_server
  }
}
```

Detalhes, variáveis e outras formas de rodar o relay (Fly.io, Node direto): [relay/README.md](relay/README.md).

### Opção 3: só no computador da rede de casa

Dá para rodar o relay num computador da casa ou do consultório e acessar de fora com um túnel (Cloudflare Tunnel ou Tailscale Funnel, ambos com plano grátis), apontando para o mesmo par app + relay da Opção 2. Funciona, mas o computador precisa ficar ligado e a configuração é mais técnica.

| Opção | Custo | Dificuldade | Bom para |
| --- | --- | --- | --- |
| 1. Cloudflare | Grátis | Fácil | Quase todo mundo |
| 2. Servidor próprio | O preço do servidor e do domínio | Média | Quem já tem servidor e quer tudo sob controle |
| 3. Computador em casa + túnel | Grátis | Difícil | Quem gosta de mexer e deixa um computador ligado |

### Parear o celular e o computador

1. Abra o app pelo endereço publicado e crie o cofre. A sincronização liga sozinha: o app acha o relay no próprio endereço.
2. Em **Sincronização**, digite a senha e toque em **Mostrar QR code**.
3. No outro aparelho, abra o app, toque em **Parear com outro aparelho** e depois em **Ler QR code com a câmera**. Crie a senha desse aparelho e pronto: os dados descem cifrados.

O QR leva a chave do cofre: mostre só para o seu aparelho e leia **com o leitor de dentro do app**, não com a câmera do sistema. No iPhone, faça o passo 3 dentro do app instalado na Tela de Início.

Depois disso, cada aparelho sincroniza sozinho ao abrir, alguns segundos depois de cada alteração e a cada minuto. Sem internet, use **Baixar backup** num aparelho e **Importar backup deste cofre** no outro.

### Convidar a paciente para o diário

1. Na paciente, aba **Ciclo e humor**, toque em **Convidar** na faixa **Diário da paciente**. Escolha o que ela vai registrar, confirme que explicou o termo e toque em **Gerar convite**. Precisa da sincronização ligada.
2. A paciente lê o QR com a câmera do celular, ou abre o link que você mandou (**Copiar link** ou **Compartilhar…**). Quem tiver o link consegue escrever no diário: mande só para ela.
3. No celular, o diário (`<endereço do app>/diario/`) mostra o termo, pede um PIN opcional e ensina a pôr na tela inicial.
4. O que ela registra aparece na faixa do diário, no **Registro do dia**, nos gráficos e nos sinais. **Gerenciar** → **Encerrar convite** para o envio na hora; os dias já recebidos ficam no prontuário.

Como funciona por dentro: [docs/DIARIO.md](docs/DIARIO.md).

## Para desenvolvedores

```bash
npm ci
npm run dev          # app em http://localhost:5173 (manda /api para o relay local)
npm run relay        # relay em Node na porta 8787
npm test             # testes
npm run typecheck
npm run build        # app instalável em dist/
npm run site:dev     # app + relay como na Cloudflare, em http://localhost:8787
npm run desktop:dev  # programa de desktop (precisa do Rust e, no Linux, do WebKitGTK)
```

| Pasta | Conteúdo |
| --- | --- |
| `src/domain` | Regras clínicas puras: fase do ciclo, análise pré-menstrual, sinais de humor, sono e adesão |
| `src/cofre` | Criptografia, relógio lógico híbrido, armazenamento IndexedDB, cofre |
| `src/sync` | Cliente do relay, sincronização, pareamento e caixas do diário |
| `src/diario` | App da paciente (diário) |
| `src/ui` | Telas em React e gráficos em SVG |
| `relay` | Núcleo do relay (comum ao Worker e ao Node) e versão em Node com Dockerfile |
| `worker` | Worker da Cloudflare: entrega o app e o relay em `/api` (Durable Objects) |
| `src-tauri` | Programa de desktop (Tauri 2) |

- Projeto completo (referências, ciclos clínicos, algoritmos, modelo de dados, LGPD e CFP): [docs/PROJETO.md](docs/PROJETO.md).
- Regras de interface: [DESIGN.md](DESIGN.md). Regras para quem contribui (pessoas e agentes): [CLAUDE.md](CLAUDE.md).
- **Gerar instaladores:** suba a versão em `package.json`, `src-tauri/tauri.conf.json` e `src-tauri/Cargo.toml` e crie a tag igual (`git tag v0.1.1 && git push origin v0.1.1`). O GitHub Actions gera os instaladores de Windows, Linux e macOS num rascunho em *Releases*. Para um teste rápido: aba *Actions* → *Desktop* → *Run workflow*. Cada geração gasta minutos do GitHub Actions.
