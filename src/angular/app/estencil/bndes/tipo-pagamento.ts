/** O tipo do pagamento, que o contracheque não informa: quem importa é que diz, se quiser. */
export const TIPOS_DE_PAGAMENTO = [
  { valor: "mensal", descricao: "Mensal" },
  { valor: "adiantamento", descricao: "Adiantamento" },
  { valor: "13-1a-parcela", descricao: "13º salário 1ª parcela" },
  { valor: "13", descricao: "13º salário" },
  { valor: "13-diferenca", descricao: "13º salário diferença" },
  { valor: "plr", descricao: "PLR" },
  { valor: "gratificacao", descricao: "Gratificação salarial" },
] as const;

export type TipoDePagamento = (typeof TIPOS_DE_PAGAMENTO)[number]["valor"];
