# GitHub Copilot / AI agent instructions for CORE_BORO_WEB

Breve: este repo es una aplicación Angular moderna (v21.x) creada con `bootstrapApplication`. Usa señales (`signal`) y la detección de cambios `OnPush`. Aquí están las convenciones y puntos críticos para que un agente sea productivo rápido.

## Ejecutar / flujo de desarrollo
- Desarrollo local: `npm start` (ejecuta `ng serve`, puerto por defecto `4200`).
- Build: `npm run build` (usa `@angular/build`).
- Tests unitarios: `npm test` (Vitest integrado vía Angular builder).

## Arquitectura - visión general
- Single-app Angular (workspace `untitled` en `angular.json`) con `bootstrapApplication` en `src/main.ts`.
- Enrutador provisto con `provideRouter(routes)` en `src/app/app.config.ts`.
- Componentes usan `templateUrl` + archivos `.html` y estilos locales `.css`.
- Estructura de features: `src/app/Modules/*` (p. ej. `home`).

Por qué: la app usa APIs reactivas modernas de Angular (señales) y `OnPush` para rendimiento; las modificaciones deben respetar ese patrón.

## Patrones y convenciones del código (importantes)
- Estado local reactivo: usan `signal()` en componentes (ej.: `src/app/Modules/home/home.ts`).
  - Ejemplo: `protected readonly sidebarOpen = signal(false);` — las plantillas llaman a `sidebarOpen()`.
  - Mutaciones: usan `.set()` y `.update()`; mantener este enfoque al añadir estado.
- Detección de cambios: `ChangeDetectionStrategy.OnPush` está presente en componentes raíz y en `home`; por eso las señales son la fuente de verdad.
- Plantillas: usan la nueva sintaxis de control de flujo de Angular (`@if`, `@for`) en archivos `.html`. NO reemplazar automáticamente por `*ngIf`/`*ngFor` — preserve esa sintaxis.
- Components: no todos son `standalone: true`; fijarse en `imports` del decorador cuando se agreguen dependencias.

## Archivos clave (referencias rápidas)
- App bootstrap: [src/main.ts](src/main.ts)
- Configuración del router: [src/app/app.config.ts](src/app/app.config.ts)
- Root component: [src/app/app.ts](src/app/app.ts)
- Ejemplo de componente con señales y sidebar: [src/app/Modules/home/home.ts](src/app/Modules/home/home.ts)
- Plantilla correspondiente: [src/app/Modules/home/home.html](src/app/Modules/home/home.html)
- Angular CLI / builders: [angular.json](angular.json)

## Estilos y activos
- Tailwind está presente (dependencias `tailwindcss`, `@tailwindcss/postcss`) y `src/styles.css` es importado desde `angular.json`.
- Recursos estáticos (imágenes SVG/PNG) se encuentran en `public/figma*` y se sirven como assets desde `angular.json`.

## Tests y ejecución
- Ejecutar `npm test` para correr las pruebas unitarias con Vitest.
- Si añades tests que interactúan con señales / `OnPush`, preferir tests de unidad que usen APIs de signals en lugar de depender de la detección de cambios tradicional.

## Cambios frecuentes y ejemplos prácticos
- Añadir estado: crear `protected readonly myState = signal<T>(initial)` y exponer funciones `set`/`update` para mutarlo; plantillas deben llamar a `myState()`.
- Toggle pattern (ejemplo existente):

```ts
protected toggleSidebar(): void {
  this.sidebarOpen.update(v => !v);
}
```

- Evitar: introducir `setTimeout`/`Promise` para forzar detección; en su lugar, actualizar señales.

## Integraciones externas
- No se detectan APIs remotas en el árbol fuente actual. Si se añaden servicios HTTP, registrar providers en `app.config.ts` o dentro de providers locales de componentes.

## Qué evitar al editar automáticamente
- No transformar la nueva sintaxis de plantillas (`@if/@for`) a `*ngIf/*ngFor` sin revisar el contexto.
- No eliminar `ChangeDetectionStrategy.OnPush` a menos que exista una razón clara; cambiarlo implica replantear todo el flujo de datos reactivos.

## Preguntas abiertas para el mantenedor (por favor confirmar)
- ¿Desean que los componentes sean convertidos a `standalone: true` progresivamente? (impacta generación y pruebas).
- ¿Hay convenciones de nombres adicionales para `Modules/` o estructura de carpetas feature que debamos respetar?

---
Si quieres, actualizo esto con ejemplos adicionales (p. ej. cómo añadir un servicio HTTP o una nueva ruta) o lo traduzco al inglés. ¿Hay algo específico que quieras que añada o corrija? 
