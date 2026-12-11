// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

// Evita a janela de console extra no Windows em modo release. Não remover.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
  prontuario_livre_lib::run();
}
