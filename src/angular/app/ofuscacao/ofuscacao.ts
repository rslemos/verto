import type { Falsos } from "./falsos";
import type { MotorOfuscadora } from "./motor";
import { Preservadas } from "./preservadas";

/**
 * A ofuscação de um arquivo, pedida de novo a cada mudança nas palavras preservadas.
 * As mesmas palavras dão o mesmo resultado, e não outro sorteio.
 */
export class Ofuscacao {
  private motor: Promise<MotorOfuscadora> | undefined;
  private ultimo: { readonly preservadas: string; readonly resultado: Promise<Blob> } | undefined;
  // a configuração do motor vale para o resultado em construção: um resultado por vez
  private fila: Promise<unknown> = Promise.resolve();

  constructor(private readonly arquivo: Blob, private readonly falsos: Falsos) {}

  /** O arquivo ofuscado, com as palavras preservadas escritas como na whitelist. */
  resultado(preservadas: string): Promise<Blob> {
    if (this.ultimo?.preservadas === preservadas) return this.ultimo.resultado;
    const resultado = this.fila.then(async () => {
      const motor = await (this.motor ??= abreMotor(this.arquivo, this.falsos));
      motor.config = { preservadas: new Preservadas(preservadas) };
      return motor.resultadoOfuscado();
    });
    this.fila = resultado.catch(() => undefined);
    this.ultimo = { preservadas, resultado };
    return resultado;
  }
}

async function abreMotor(arquivo: Blob, falsos: Falsos): Promise<MotorOfuscadora> {
  // sob demanda: a pdf-lib só é carregada por quem de fato ofusca, não na abertura do app
  const { MotorOfuscadora } = await import("./motor");
  return MotorOfuscadora.de(arquivo, falsos);
}
