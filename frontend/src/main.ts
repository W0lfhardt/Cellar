import "zone.js";
import { bootstrapApplication } from "@angular/platform-browser";
import { provideZoneChangeDetection } from "@angular/core";
import { App } from "./app";
bootstrapApplication(App, { providers: [provideZoneChangeDetection()] }).catch(
  console.error,
);
