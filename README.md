# Untitled

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 21.1.4.

## Documentacion General De Navegacion De Modulos

La aplicacion usa un flujo basado en estado reactivo para mostrar modulos dentro de la pantalla principal (`Home`) sin cambiar de ruta para cada opcion del sidebar.

### Flujo general

1. El usuario selecciona una opcion del submenu en el sidebar.
2. `SidebarMenu` emite el evento `optionSelect` con `{ section, option }`.
3. `Layout` recibe ese evento en `onMenuOptionSelected(...)`.
4. `Layout` actualiza el estado global en `NavigationStateService` usando `setModule(...)` o `setPlaceholder(...)`.
5. `Home` consume ese estado (signals) y decide que componente renderizar con `@if` en el template.

### Archivos clave

- Rutas principales: `src/app/app.routes.ts`
- Contenedor principal (header, sidebar, footer): `src/app/Modules/layout/layout.html`
- Logica de seleccion del menu: `src/app/Modules/layout/layout.ts`
- Estado compartido de navegacion: `src/app/core/services/navigation-state.service.ts`
- Renderizado dinamico de modulos: `src/app/Modules/home/home.ts` y `src/app/Modules/home/home.html`
- Emision de eventos del menu lateral: `src/app/components/sidebar-menu/sidebar-menu.ts`

### Mapeo actual de opciones de menu

- `Cartera y operaciones -> Clientes` carga modulo `pic`.
- `Catalogos -> Sucursales` carga modulo `branch-form`.
- `Catalogos -> Zonas` carga modulo `area-form`.
- `Catalogos -> Clasificacion de Negocio` carga modulo `commerce-form`.
- Opciones sin modulo implementado se muestran como `placeholder`.

### Condicion para habilitar menu

El submenu requiere una sucursal seleccionada. Esta condicion se valida en `Layout` con `hasSelectedBranch()` a partir del query param `branch`.

### Breadcrumbs en Catalogos

Las opciones implementadas de `Catalogos` muestran breadcrumb encima del modulo:

- `Inicio > Catalogos > Sucursales`
- `Inicio > Catalogos > Zonas`
- `Inicio > Catalogos > Clasificacion de Negocio`

El breadcrumb se renderiza en `src/app/Modules/home/home.html` junto al componente del modulo seleccionado.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
