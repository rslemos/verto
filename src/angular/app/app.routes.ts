import type { Routes } from "@angular/router";
import { comEntrega } from "./importacao/entrega";
import { Importacao } from "./importacao/importacao";
import { Inicial } from "./inicial/inicial";
import { PredicaoInforme } from "./predicao-informe/predicao-informe";

export const rotas: Routes = [
  { path: "", title: "Verto", component: Inicial },
  { path: "importacao", title: "Importação", component: Importacao, canActivate: [comEntrega] },
  { path: "informe", title: "Predição do informe", component: PredicaoInforme },
];
