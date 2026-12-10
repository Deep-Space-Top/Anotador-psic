// Evita a janela de console extra no Windows em modo release. Não remover.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
  anotador_lib::run();
}
