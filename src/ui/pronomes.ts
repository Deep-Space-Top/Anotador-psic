/** Lê os pronomes do formulário de cadastro: a opção pronta, ou o texto de "outro". Vazio vira undefined. */
export function lerPronomes(d: FormData): string | undefined {
  const escolha = String(d.get('pronomesEscolha') ?? '')
  const texto = escolha === 'outro' ? String(d.get('pronomesOutro') ?? '') : escolha
  return texto.trim() || undefined
}
