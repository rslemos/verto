import type { Routes } from "@angular/router";
import { comEntrega } from "./importacao/entrega";
import { Importacao } from "./importacao/importacao";
import { Inicial } from "./inicial/inicial";
import { comPapeis } from "./previsao-informe/papeis-escolhidos";
import { PrevisaoInforme } from "./previsao-informe/previsao-informe";
import { ResultadoDaPrevisao } from "./previsao-informe/resultado-da-previsao";

export const rotas: Routes = [
  { path: "", title: "Verto", component: Inicial },
  { path: "importacao", title: "Importação", component: Importacao, canActivate: [comEntrega] },
  { path: "informe", title: "Previsão do informe", component: PrevisaoInforme },
  { path: "informe/matriz", title: "Previsão do informe", component: ResultadoDaPrevisao, canActivate: [comPapeis] },
];
