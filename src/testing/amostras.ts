import { readdir } from "node:fs/promises";
import { readFile } from "node:fs/promises";
import { writeFile } from "node:fs/promises";
import { expect } from "vitest";
import { it } from "vitest";

// spike(#29): o jeito dos testes de leitura com gabarito

const AMOSTRAS = "amostras";
const SEM_AMOSTRAS = process.env["VERTO_SEM_AMOSTRAS"] === "1";
const REGRAVA = process.env["VERTO_REGRAVA_GABARITOS"] === "1";

const todas = (await readdir(AMOSTRAS, { recursive: true }).catch(() => [])).filter(f => f.endsWith(".pdf"));

/**
 * As amostras de um estêncil, em amostras/<estencilId>/, e as de todos os outros.
 * Sem amostras do estêncil, um teste falha e diz como rodar sem elas: a falta de amostras não passa calada.
 */
export function amostrasDe(estencilId: string): { readonly deste: readonly string[]; readonly outras: readonly string[] } {
  const deste = todas.filter(f => f.startsWith(`${estencilId}/`));
  if (deste.length === 0 && !SEM_AMOSTRAS) {
    it(`tem amostras em ${AMOSTRAS}/${estencilId}/`, () => {
      throw new Error(`Sem amostras em ${AMOSTRAS}/${estencilId}/. Para rodar sem elas: VERTO_SEM_AMOSTRAS=1`);
    });
  }
  return { deste, outras: todas.filter(f => !f.startsWith(`${estencilId}/`)) };
}

export function leAmostra(amostra: string): Promise<Uint8Array> {
  return readFile(`${AMOSTRAS}/${amostra}`);
}

/**
 * Confere o extraído com o gabarito ao lado da amostra: x.pdf tem o gabarito x.extraido.json.
 * Com VERTO_REGRAVA_GABARITOS=1, regrava o gabarito em vez de conferir; o git diff mostra o que mudou.
 */
export async function confereGabarito(amostra: string, extraido: unknown): Promise<void> {
  if (extraido === undefined) throw new Error(`O estêncil não reconheceu a amostra ${amostra}`);
  const gabarito = `${AMOSTRAS}/${amostra.replace(/\.pdf$/, ".extraido.json")}`;
  // o gabarito é JSON: o campo undefined some, como sumiria ao gravar o extraído no banco
  const comoJson = `${JSON.stringify(extraido, null, 2)}\n`;
  if (REGRAVA) {
    await writeFile(gabarito, comoJson);
    return;
  }
  const esperado = await readFile(gabarito, "utf8").catch(() => {
    throw new Error(`Sem gabarito ${gabarito}. Para criá-lo: npm run test:gabaritos`);
  });
  expect(JSON.parse(comoJson)).toEqual(JSON.parse(esperado));
}
