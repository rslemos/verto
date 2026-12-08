/** Entrega o conteúdo como download; o Electron decide onde salvar. */
export function baixa(dados: Blob, nome: string): void {
  const url = URL.createObjectURL(dados);
  const link = document.createElement("a");
  link.href = url;
  link.download = nome;
  link.click();
  // depois do clique, quando o download já pegou o conteúdo
  setTimeout(() => URL.revokeObjectURL(url));
}
