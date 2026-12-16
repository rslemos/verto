import { Component } from "@angular/core";
import { Importacao } from "./importacao/importacao";

@Component({
  imports: [Importacao],
  selector: "app-root",
  template: "<app-importacao/>",
})
export class App {}
