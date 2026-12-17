import type { Routes } from "@angular/router";
import { comArquivos } from "./importacao/entrega";
import { Importacao } from "./importacao/importacao";
import { Inicial } from "./inicial/inicial";

export const rotas: Routes = [
  { path: "", component: Inicial },
  { path: "importacao", component: Importacao, canActivate: [comArquivos] },
];
