/** Lê o nome do arquivo no cabeçalho "Content-Disposition" enviado pelo servidor. */
export function nomeDoCabecalho(cabecalho: string | null, padrao: string): string {
  if (cabecalho) {
    const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(cabecalho);
    if (utf8) {
      try {
        return decodeURIComponent(utf8[1]);
      } catch {
        // Cai para o formato simples abaixo.
      }
    }

    const simples = /filename="?([^";]+)"?/i.exec(cabecalho);
    if (simples) return simples[1];
  }
  return padrao;
}

/** Faz o navegador baixar o arquivo. */
export function salvarArquivo(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}