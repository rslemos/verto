// sem nada do banco nem da tela: o aprendizado usa este tipo também dentro de um Web Worker

/** As somas de um ano, em centavos: cada verba, pelo código, e cada campo do informe, se o ano tem informe. */
export interface SomasDoAno {
  readonly ano: number;
  readonly verbas: ReadonlyMap<string, bigint>;
  readonly campos: ReadonlyMap<string, bigint> | undefined;
}
