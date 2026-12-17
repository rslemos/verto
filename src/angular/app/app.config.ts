import { ApplicationConfig } from "@angular/core";
import { provideBrowserGlobalErrorListeners } from "@angular/core";
import { Title } from "@angular/platform-browser";
import { provideRouter } from "@angular/router";
import { TituloComBanco } from "./banco/banco";
import { rotas } from "./app.routes";

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(rotas),
    { provide: Title, useClass: TituloComBanco },
  ],
};
