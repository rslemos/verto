import type { TestProject } from "vitest/node";

/**
 * Identifica a execução para os testes de banco saberem quando chegaram primeiro: quem chega primeiro limpa as
 * sobras da execução anterior. Não toca no banco aqui, para que rodar só os testes de lógica não precise de Postgres.
 */
export default function setup(project: TestProject): void {
  project.provide("execucao", `${process.pid}-${Date.now()}`);
}
