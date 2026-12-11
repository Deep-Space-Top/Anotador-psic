// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later
// Aplica as preferências de Aparência (src/ui/preferenciasAparencia.ts) antes do primeiro desenho. O app aplica de novo,
// com validação completa, ao carregar; aqui só os valores conhecidos, sem dependências.
;(function () {
  try {
    var a = JSON.parse(localStorage.getItem('prontuario-livre.aparencia') || 'null')
    if (!a || typeof a !== 'object') return
    var d = document.documentElement.dataset
    var um = function (chave, valor, validos) {
      if (validos.indexOf(valor) >= 0) d[chave] = valor
    }
    um('tema', a.tema, ['claro', 'escuro'])
    um('fonte', a.fonte, ['legivel', 'serifada'])
    um('cor', a.cor, ['verde', 'roxo', 'grafite'])
    um('paleta', a.paleta, ['vermelho-verde', 'azul-amarelo'])
    if (a.espacoAmplo === true) d.espaco = 'amplo'
    if (a.contrasteAlto === true) d.contraste = 'alto'
    if ([112.5, 125, 137.5, 150].indexOf(a.tamanho) >= 0) document.documentElement.style.fontSize = a.tamanho + '%'
  } catch (e) {
    // Sem armazenamento: fica o padrão.
  }
})()
