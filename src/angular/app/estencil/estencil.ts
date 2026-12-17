import type { Signal } from "@angular/core";
import type { Type } from "@angular/core";
import type { WritableSignal } from "@angular/core";
import type { Pdf } from "../pdf/pdf";
import type { Documento } from "./documento";
import type { Importado } from "./documento";
import type { Ficha } from "./ficha";
import type { Sessao } from "./ficha";

export interface DadosExtraidos {
  readonly estencilId: string;
  /** De 0 a 1: o quanto o arquivo parece ser do tipo do estêncil. */
  readonly confianca: number;
  /** O arquivo já gravado com o mesmo conteúdo. Só existe no duplicado, e o duplicado nunca é gravado. */
  readonly importado?: Importado;
}

/**
 * Por que o usuário não pode salvar o arquivo.
 * - `motivo`: para quem decide sem tela, como a importação de um lote.
 * - `mensagem`: para o usuário, na tela.
 */
export interface Impedimento {
  readonly motivo: "duplicado" | "invalido";
  readonly mensagem: string;
}

/** Quem leu o arquivo, como aparece no cabeçalho da confirmação: o texto, e o ícone só com o seu texto alternativo. */
export type Badge =
  | { readonly texto: string }
  | { readonly texto: string; readonly icone: string; readonly alt: string };

/** Como o app chama os arquivos do estêncil. */
export interface Nome {
  /** Como em "Arquivo já importado …, como pagamento do BNDES". */
  readonly singular: string;
  /** Como em "Aplicar aos próximos pagamentos do BNDES". */
  readonly plural: string;
}

/**
 * Reconhece um tipo de documento, extrai os dados dele e os salva.
 * - `D`: os dados extraídos do documento.
 * - `C`: o complemento, isto é, as informações extras dadas pelo usuário.
 */
export interface Estencil<D extends DadosExtraidos = DadosExtraidos, C extends object = object> {
  readonly id: D["estencilId"];
  readonly badge: Badge;
  readonly nome: Nome;
  tentaExtrair(documento: Documento): Promise<D | undefined>;
  /** O complemento mostrado pelo form antes de o usuário mexer. */
  complementoInicial(): C;
  /** Carrega o form do estêncil só quando ele é usado: o form não entra no pacote inicial do app. */
  formulario(): Promise<Type<Formulario<D, C>>>;
  salva(documento: Documento, extraido: D, complemento: C): Promise<void>;
  /** Se o extraído, com o complemento editado pelo usuário, já pode ser salvo. Sem este método, sempre pode. */
  podeSalvar?(extraido: D, complemento: C): true | Impedimento;
}

/**
 * Vê o documento depois do pipeline, e sempre responde: com a ficha dele mesmo, ou com a do melhor.
 * - `melhor`: a ficha que saiu do pipeline; `undefined` se nenhum estêncil reconheceu o documento.
 * - `sessao`: a sessão do próprio final, para abrir a ficha dele.
 */
export interface Final<D extends DadosExtraidos = DadosExtraidos, C extends object = object>
  extends Omit<Estencil<D, C>, "tentaExtrair"> {
  /** O que o final faz com o arquivo, como no selo e no botão principal da confirmação: "Importar", por exemplo. */
  readonly acao: string;
  /** Como a tela do automático diz o que o final está fazendo: "Importando", por exemplo. */
  readonly andamento: string;
  /** Como o resumo do lote chama o arquivo salvo, no singular: "importado", por exemplo. */
  readonly salvo: string;
  finaliza(documento: Documento, melhor: Ficha | undefined, sessao: Sessao<D, C>): Promise<Ficha>;
}

/**
 * O contrato de todo form de estêncil: mostra o extraído e entrega o complemento editado pelo usuário.
 * O form recebe também o PDF do arquivo, para mostrá-lo ao lado do extraído. Sem PDF, o form decide o que mostrar.
 * No form, o extraido é um input, e o complemento é um model. O contrato usa Signal e WritableSignal por causa da
 * lista de estênceis. Essa lista mistura estênceis com extraídos diferentes. Com InputSignal e ModelSignal, o
 * TypeScript recusaria o form de um extraído específico no lugar do form de um extraído qualquer.
 */
export interface Formulario<D extends DadosExtraidos, C extends object> {
  readonly extraido: Signal<D>;
  readonly complemento: WritableSignal<C>;
  /** `undefined` se o arquivo não é PDF. */
  readonly pdf: Signal<Pdf | undefined>;
}
