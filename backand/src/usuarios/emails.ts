/** Nome vira o começo do e-mail institucional: "José da Silva" -> "jose-da-silva". */
export function slugNome(nome: string): string {
  const slug = nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
    .replace(/-+$/, '');

  return slug || 'aluno';
}

/** O e-mail termina com @dominio? (ignora maiúsculas) */
export function ehDoDominio(email: string, dominio: string): boolean {
  return email.trim().toLowerCase().endsWith(`@${dominio.toLowerCase()}`);
}

/** E-mails da coordenação seguem o padrão nome.admin@gmail.com */
export const PADRAO_ADMIN = /^[a-z0-9][a-z0-9._-]*\.admin@gmail\.com$/;

export const PREFIXO_ADMIN = 'Adm - ';

/** "Maria Souza" ou "Adm - Maria Souza" viram sempre "Adm - Maria Souza". */
export function nomeAdmin(nome: string): string {
  const limpo = nome
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^adm\s*-\s*/i, '');
  return `${PREFIXO_ADMIN}${limpo}`;
}

/** Tira o "Adm - " do começo (usado para cumprimentar a pessoa no e-mail). */
export function semPrefixoAdmin(nome: string): string {
  return nome.replace(/^adm\s*-\s*/i, '');
}