/** Mantém as quebras de linha, tira os espaços das pontas e trata texto vazio como "não informado". */
export const textoLivre = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;