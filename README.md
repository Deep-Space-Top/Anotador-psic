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
- **Cofre cifrado:** AES-GCM 256 com a WebCrypto; a chave fica embrulhada pela senha de cada aparelho (PBKDF2, 600 mil iterações). Bloqueio após 10 min em segundo plano.
- **Sincronização:** pareamento por QR code e relay que só vê dados cifrados. Backup cifrado em arquivo como alternativa sem servidor.
- **Paciente de exemplo** fictícia, para conhecer os gráficos sem digitar dados reais.

O desenho completo (referências, ciclos clínicos e evidências, algoritmos, modelo de dados, LGPD e CFP) está em [docs/PROJETO.md](docs/PROJETO.md).

## Abrir no Linux agora

Sem instalador: o app roda no navegador a partir do código. Precisa de Node 22 e de Chrome ou Chromium.

O repositório é privado. Clone com a CLI do GitHub (`gh auth login`, depois `gh repo clone Deep-Space-Top/anotador-psic`) ou com `git clone` usando seu token.

```bash
gh repo clone Deep-Space-Top/anotador-psic
cd anotador-psic
git checkout claude/project-thread-y3xkb9   # só enquanto este ramo não entrar na main; depois use main
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

Abra http://127.0.0.1:4173 no Chrome ou Chromium. Para instalar como app, use o ícone de instalar na barra de endereço ou o menu ⋮ → **Instalar Anotador**. Use `npm run preview` e não `npm run dev` para isso, porque o service worker só roda no build.

Para parar, use Ctrl+C no terminal. Para atualizar depois: `git pull && npm ci && npm run build`.

## Instalar

### Android, Chromebook, notebook com Android

1. Publique o app num endereço HTTPS (veja "Publicar o app" abaixo).
2. Abra o endereço no Chrome e toque em **Instalar app** (menu ⋮ ou ícone na barra de endereço).
3. O app fica na tela inicial e abre sem internet.

### Windows (e macOS, Linux)

- **Versão publicada:** crie uma tag (`git tag v0.1.0 && git push --tags`). O GitHub Actions gera os instaladores num rascunho em *Releases*; publique o rascunho e baixe o `.msi` ou o `-setup.exe`.
- **Teste rápido:** aba *Actions* → *Desktop* → *Run workflow*. Ao terminar, os instaladores ficam em *Artifacts*.

Os instaladores ainda não têm assinatura de código: na primeira abertura o Windows mostra o aviso do SmartScreen ("Mais informações" → "Executar assim mesmo").

## Sincronizar celular e computador

1. Crie o cofre no computador.
2. Configure o endereço do relay em **Sincronização** (veja [relay/README.md](relay/README.md)).
3. Ainda em Sincronização, informe o endereço público do app e toque em **Mostrar QR code**.
4. No celular, leia o QR com a câmera. O link abre o app, que pede uma senha para o celular e baixa os dados.

Dali em diante cada aparelho sincroniza sozinho ao abrir, alguns segundos depois de cada alteração e a cada minuto. Sem relay, use **Baixar backup** num aparelho e **Importar backup deste cofre** no outro.

<img src="docs/img/celular.png" alt="App no celular" width="300">

## Publicar o app (PWA)

O site entrega só o código: os dados nunca passam por ele.

- **Cloudflare Pages:** conecte este repositório, comando de build `npm run build`, pasta de saída `dist`.
- **Netlify:** mesmo comando e pasta; ou rode `npm run build` e arraste a pasta `dist` em app.netlify.com/drop.
- O GitHub Pages só publica repositório privado em plano pago.

## Desenvolvimento

```bash
npm install
npm run dev          # app em http://localhost:5173
npm test             # 56 testes: ciclo, sinais, criptografia, cofre, sincronização, relay
npm run typecheck
npm run build        # PWA em dist/
npm run relay        # relay local na porta 8787
npm run desktop:dev  # programa de desktop (precisa do Rust e, no Linux, do WebKitGTK)
```

| Pasta | Conteúdo |
| --- | --- |
| `src/domain` | Regras clínicas puras: fase do ciclo, análise pré-menstrual, sinais de humor, sono e adesão |
| `src/cofre` | Criptografia, relógio lógico híbrido, armazenamento IndexedDB, cofre |
| `src/sync` | Cliente do relay, rodada de sincronização, link de pareamento |
| `src/ui` | Telas em React e gráficos em SVG |
| `relay` | Servidor de sincronização sem dependências, com Dockerfile |
| `src-tauri` | Empacotamento de desktop (Tauri 2) |

## Privacidade

- Nenhum dado sai do aparelho sem cifra. O relay e o site nunca recebem a chave do cofre.
- O QR code de pareamento leva a chave: ele só aparece depois da senha e some em 2 minutos.
- Não há recuperação de senha por desenho. Mantenha um segundo aparelho pareado ou backups.
- O CFP exige guardar o prontuário por pelo menos 5 anos; encerrar uma paciente não apaga nada.

Este software organiza registros clínicos e não substitui avaliação profissional, orientação jurídica nem do CRP.
