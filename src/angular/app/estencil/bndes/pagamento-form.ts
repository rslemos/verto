import { JsonPipe } from "@angular/common";
import { Component } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { MatFormField } from "@angular/material/form-field";
import { MatLabel } from "@angular/material/form-field";
import { MatOption } from "@angular/material/select";
import { MatSelect } from "@angular/material/select";
import type { DadosExtraidosPagamentoBndes } from "./pagamento";
import { TIPOS_DE_PAGAMENTO } from "./tipo-pagamento";
import type { TipoDePagamento } from "./tipo-pagamento";

@Component({
  selector: "app-estencil-pagamento-bndes-form",
  imports: [JsonPipe, MatFormField, MatLabel, MatOption, MatSelect],
  template: `
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>Tipo do pagamento</mat-label>
      <mat-select [(value)]="tipo">
        <mat-option [value]="undefined">—</mat-option>
        @for (t of tipos; track t.valor) {
          <mat-option [value]="t.valor">{{ t.descricao }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
    <pre>{{ extraido() | json }}</pre>
  `,
  styles: [`
    mat-form-field {
      width: 320px;
      margin-bottom: 16px;
    }

    pre {
      margin: 0;
      font-size: 12px;
    }
  `],
})
export class EstencilPagamentoBndesForm {
  readonly extraido = input.required<DadosExtraidosPagamentoBndes>();
  readonly tipo = model<TipoDePagamento | undefined>(undefined);
  protected readonly tipos = TIPOS_DE_PAGAMENTO;
}
