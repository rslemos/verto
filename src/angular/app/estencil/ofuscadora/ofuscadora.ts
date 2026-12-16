import { inject } from "@angular/core";
import { Download } from "../../download";
import { nomeOfuscado } from "../../ofuscacao/embaralha";
import { Falsos } from "../../ofuscacao/falsos";
import { Ofuscacao } from "../../ofuscacao/ofuscacao";
import { Preservadas } from "../../ofuscacao/preservadas";
import { guardado } from "../../util/guardado";
import type { Documento } from "../documento";
import type { DadosExtraidos } from "../estencil";
import type { Final } from "../estencil";
import type { Impedimento } from "../estencil";
import type { Ficha } from "../ficha";
import type { Sessao } from "../ficha";

/** A ofuscadora não extrai nada: ela só reescreve o arquivo. */
export interface DadosExtraidosOfuscadora extends DadosExtraidos {
  readonly estencilId: "ofuscadora";
  readonly ofuscacao: Ofuscacao;
}

/** Informações extras dadas pelo usuário para ofuscar: a whitelist, como foi escrita. */
export interface ComplementoOfuscadora {
  readonly preservadas: string;
}

/** O final do modo ofuscar. Salvar, para a ofuscadora, é baixar o PDF ofuscado. */
export class EstencilOfuscadora implements Final<DadosExtraidosOfuscadora, ComplementoOfuscadora> {
  readonly id = "ofuscadora" as const;
  readonly badge = { icone: "ofuscacao.svg", alt: "Máscara", texto: "Ofuscação" };
  readonly nome = { singular: "arquivo a ofuscar", plural: "arquivos a ofuscar" };
  readonly acao = "Ofuscar";
  readonly andamento = "Ofuscando";
  readonly salvo = "ofuscado";
  private readonly falsos = inject(Falsos);
  private readonly download = inject(Download);
  /** A última whitelist confirmada. */
  private readonly preservadas = guardado("verto.preservadas");

  // fica com todo arquivo: a ofuscadora ainda não usa o melhor
  async finaliza(
    documento: Documento,
    _melhor: Ficha | undefined,
    sessao: Sessao<DadosExtraidosOfuscadora, ComplementoOfuscadora>,
  ): Promise<Ficha> {
    const ofuscacao = new Ofuscacao(documento.comoBlob(), this.falsos);
    return sessao.abreFicha({ estencilId: "ofuscadora", confianca: 0, ofuscacao }, documento);
  }

  complementoInicial(): ComplementoOfuscadora {
    return { preservadas: this.preservadas() };
  }

  podeSalvar(_extraido: DadosExtraidosOfuscadora, { preservadas }: ComplementoOfuscadora): true | Impedimento {
    const { erros } = new Preservadas(preservadas);
    if (erros.length === 0) return true;
    return { motivo: "invalido", mensagem: `Palavras preservadas com erro: ${erros.join("; ")}` };
  }

  async formulario() {
    return (await import("./ofuscadora-form")).EstencilOfuscadoraForm;
  }

  async salva(
    _documento: Documento,
    { ofuscacao }: DadosExtraidosOfuscadora,
    { preservadas }: ComplementoOfuscadora,
  ): Promise<void> {
    this.download.baixa(await ofuscacao.resultado(preservadas), nomeOfuscado());
    this.preservadas.set(preservadas);
  }
}
