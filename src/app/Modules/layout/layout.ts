import {ChangeDetectionStrategy, Component, DestroyRef, inject, signal} from '@angular/core';
import {ActivatedRoute, Router, RouterOutlet} from '@angular/router';
import {finalize} from 'rxjs';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {AppHeader} from '../../components/app-header/app-header';
import {SidebarMenu} from '../../components/sidebar-menu/sidebar-menu';
import {Loader} from '../../components/loader/loader';
import {AppFooter} from '../../Shared/footer/footer';
import type {SidebarSection} from '../../components/sidebar-menu/sidebar-menu.types';
import {NavigationStateService} from '../../core/services/navigation-state.service';
import {AuthService} from '../login/Services/auth.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [AppHeader, SidebarMenu, RouterOutlet, AppFooter, Loader],
  templateUrl: './layout.html',
  styleUrl: './layout.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Layout {
  // Mostrar el sidebar por defecto en pantallas anchas para evitar que aparezca vacío
  protected readonly sidebarOpen = signal(typeof window !== 'undefined' && window.innerWidth >= 1024);
  protected readonly expandedSection = signal<string | null>(null);
  protected readonly selectedSection = signal<string | null>(null);
  protected readonly isLoggingOut = signal(false);
  protected readonly hasSelectedBranch = signal(false);

  protected readonly sidebarSections = signal<SidebarSection[]>([
    {
      label: 'Catálogos',
      options: [
        {label: 'Sucursales'},
        {label: 'Zonas'},
        {label: 'Nacionalidad'},
        {label: 'Línea de crédito'},
        {label: 'Clasificación de Negocio'},
      ],
    },
    {
      label: 'Gestión de solicitudes',
      options: [
        {label: 'Bandeja de solicitudes', badge: 4},
        {label: 'Bandeja de créditos'},
        {label: 'Anular solicitud'},
        {label: 'Analizar riesgo'},
        {label: 'Comité de crédito'},
        {label: 'Expediente'},
      ],
    },
    {
      label: 'Cartera y operaciones',
      options: [
        {label: 'Clientes'},
        {label: 'Créditos'},
        {label: 'Estado de cuenta'},
        {label: 'Expediente'},
      ],
    },
    {
      label: 'Recuperación de cartera',
      options: [
        {label: 'Monitor de mora'},
        {label: 'Gestión de compromisos'},
        {label: 'Reestructuración'},
        {label: 'Reasignación de cartera'},
      ],
    },
    {
      label: 'Caja y contabilidad',
      options: [
        {label: 'Caja/Recepción de pagos'},
        {label: 'Conciliación'},
        {label: 'Comisiones'},
        {label: 'Arqueo diario'},
        {label: 'Arqueo de Bodega'},
      ],
    },
    {
      label: 'Herramientas',
      options: [
        {label: 'Metas de colocación'},
        {label: 'Simulador de crédito'},
      ],
    },
    {
      label: 'Reportes',
      options: [{label: 'Reporte de mora'},
        {label: 'Reporte de desembolsos'},
        {label: 'Reporte de Adjudicaciones'}],
    },
    {
      label: 'Administración',
      options: [{label: 'Placeholder'}],
    },
  ]);

  private readonly navigationState = inject(NavigationStateService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly authenticatedUserName = this.authService.authenticatedUserName;

  constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((queryParams) => {
        const branchFromQuery = queryParams.get('branch');
        const hasBranch = !!branchFromQuery && branchFromQuery.trim().length > 0;
        this.hasSelectedBranch.set(hasBranch);

        if (!hasBranch) {
          this.selectedSection.set(null);
          this.expandedSection.set(null);
          this.navigationState.clearModule();
          this.navigationState.clearPlaceholder();
        }
      });
  }

  protected toggleSidebar(): void {
    this.sidebarOpen.update(v => !v);
  }

  protected closeSidebar(): void {
    this.sidebarOpen.set(false);
  }

  protected logout(): void {
    const currentUserName = this.authService.authenticatedUserName().trim();

    if (currentUserName.length === 0) {
      this.completeLogout();
      return;
    }

    this.isLoggingOut.set(true);
    this.authService
      .deauthenticate(currentUserName)
      .pipe(finalize(() => {
        this.isLoggingOut.set(false);
        this.completeLogout();
      }))
      .subscribe({
        error: () => {
        },
      });
  }

  private completeLogout(): void {
    this.authService.clearAuthenticatedUserName();
    this.navigationState.clearModule();
    this.navigationState.clearPlaceholder();
    this.selectedSection.set(null);
    this.expandedSection.set(null);
    this.sidebarOpen.set(false);
    void this.router.navigate(['/login']);
  }

  protected toggleSection(sectionLabel: string): void {
    if (!this.hasSelectedBranch()) {
      return;
    }

    this.selectedSection.set(sectionLabel);
    this.expandedSection.update((currentSection) =>
      currentSection === sectionLabel ? null : sectionLabel,
    );
  }

  protected onMenuOptionSelected(selection: { option: string; section: string }): void {
    if (!this.hasSelectedBranch()) {
      return;
    }

    // Mantener el sidebar abierto al seleccionar opciones; la navegación se delega al Home.
    this.selectedSection.set(selection.section);
    this.expandedSection.set(null);

    if (selection.section === 'Cartera y operaciones' && selection.option === 'Clientes') {
      this.navigationState.setModule('pic');
      return;
    }

    if (selection.section === 'Cartera y operaciones' && selection.option === 'Créditos') {
      this.navigationState.setModule('credit-list');
      return;
    }

    if (selection.section === 'Gestión de solicitudes' && selection.option === 'Bandeja de solicitudes') {
      this.navigationState.setModule('pending-requests');
      return;
    }

    if (selection.section === 'Gestión de solicitudes' && selection.option === 'Bandeja de créditos') {
      this.navigationState.setModule('credit-inbox');
      return;
    }

    if (selection.section === 'Catálogos' && selection.option === 'Sucursales') {
      this.navigationState.setModule('branch-form');
      return;
    }

    if (selection.section === 'Catálogos' && selection.option === 'Zonas') {
      this.navigationState.setModule('area-form');
      return;
    }

    if (selection.section === 'Catálogos' && selection.option === 'Clasificación de Negocio') {
      this.navigationState.setModule('commerce-form');
      return;
    }
    if (selection.section === 'Catálogos' && selection.option === 'Línea de crédito') {
      this.navigationState.setModule('credit-type');
      return;
    }

    if (selection.section === 'Recuperación de cartera' && selection.option === 'Monitor de mora') {
      void this.router.navigate(['/credits-overdue'], {
        queryParamsHandling: 'merge',
      });
      this.navigationState.setPlaceholder(selection.option);
    }
  }
}
