import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CreditInboxFilters, CreditInboxItem, PaginatedResponse } from '../../models/credit-request.type';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CreditService } from '../../services/credit-request.service';
import { HttpErrorResponse } from '@angular/common/http';
import { BreadcrumbItem, Breadcrumbs } from "../../../../Shared/breadcrumbs/breadcrumbs";
import { Loader } from "../../../../components/loader/loader";
import { CreditDetailComponent } from "../../components/detail/detail";
import { CreditRequestFormComponent } from "../form/form";
import { PicCustomerQualitativeEvaluation, PicCustomerQuantitativeEvaluation, PicCustomerAsset } from '../../../pic/Models/pic.types';

@Component({
  selector: 'app-inbox',
  imports: [CommonModule, FormsModule, Breadcrumbs, Loader, CreditDetailComponent, CreditRequestFormComponent],
  templateUrl: './inbox.html',
  styleUrl: './inbox.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Inbox {

  private readonly creditService = inject(CreditService);

  protected readonly currentSection = signal<'inbox' | 'detail'>('inbox');
  protected readonly selectedMessageId = signal<number | null>(null);
  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly inboxItems = signal<CreditInboxItem[]>([]);
  protected readonly totalItems = signal(0);
  protected readonly totalPages = signal(1);
  protected readonly currentPage = signal(1);
  protected readonly pageSize = signal(10);

  // -------------------------
  // FILTERS
  // -------------------------
  protected filters: CreditInboxFilters = {
    pageNumber: 1,
    pageSize: 10,
    sortBy: 'date',
    sortOrder: 'desc',
  };

  protected readonly rangeStart = computed(() => {
    if (this.totalItems() === 0) return 0;
    return (this.currentPage() - 1) * this.pageSize() + 1;
  });

  protected readonly rangeEnd = computed(() => {
    return Math.min(this.currentPage() * this.pageSize(), this.totalItems());
  });

  protected readonly breadcrumbItems = computed<BreadcrumbItem[]>(() => {
    const section = this.currentSection();
    const messageId = this.selectedMessageId();

    if (section === 'detail' && messageId !== null) {
      return [
        { label: 'Inicio', href: '/home' },
        { label: 'Mensajería', href: '/home/inbox' },
        { label: 'Inbox', href: '/home/inbox' },
        { label: `Mensaje #${messageId}` },
      ];
    }

    return [
      { label: 'Inicio', href: '/home' },
      { label: 'Mensajería', href: '/home/inbox' },
      { label: 'Inbox' },
    ];
  });

  protected readonly showDecisionModal = signal(false);
  protected readonly selectedItem = signal<CreditInboxItem | null>(null);

  protected readonly decisionLoading = signal(false);
  protected readonly decisionError = signal('');

  protected decisionApproved = signal(true);
  protected decisionAmount = signal<number | null>(null);
  protected decisionObservations = signal<string>('');

  protected readonly selectedAmountRequested = computed(() =>
    this.selectedItem()?.amountRequested ?? null
  );

  protected readonly selectedCustomerName = computed(() =>
    this.selectedItem()?.customerName ?? '-'
  );

  protected readonly selectedOfficer = computed(() =>
    this.selectedItem()?.creditOfficerName ?? '-'
  );

  protected readonly selectedApplicationId = signal<number | null>(null);
  protected readonly selectedCreditDetail = signal<CreditInboxItem | null>(null);

  protected readonly activeActionMenuId = signal<number | null>(null);
  protected readonly editingCredit = signal<CreditInboxItem | null>(null);
  protected readonly showEditModal = signal(false);
  protected readonly editCreditStep = signal<'solicitud' | 'cargos' | 'garantias'>('solicitud');

  protected readonly qualitativeEvaluationsForEdit = signal<PicCustomerQualitativeEvaluation[]>([]);
  protected readonly quantitativeEvaluationForEdit = signal<PicCustomerQuantitativeEvaluation | null>(null);
  protected readonly assetsForEdit = signal<PicCustomerAsset[]>([]);

  protected readonly selectedQualitativeEvaluationId = signal<number | null>(null);

  protected readonly dropdownPosition = signal<{ top: number; left: number }>({ top: 0, left: 0 });
  $event!: MouseEvent;

  protected readonly selectedStatus = signal<string>('');

  protected readonly availableStatuses = computed(() => {
    const currentStatus = this.selectedItem()?.applicationStatus || '';
    const allStatuses = [
      { value: 'PREAPROBADO', label: 'Preaprobado', description: 'La solicitud cumple con los requisitos iniciales', color: 'blue' },
      { value: 'EN VALIDACION', label: 'En Validación', description: 'Se requiere documentación adicional', color: 'amber' },
      { value: 'APROBADO', label: 'Aprobado', description: 'La solicitud ha sido aprobada', color: 'emerald' },
      { value: 'RECHAZADO', label: 'Rechazado', description: 'La solicitud no cumple con los requisitos', color: 'red' }
    ];

    // Filtrar el estado actual para que no aparezca como opción seleccionable
    return allStatuses.filter(status => status.value !== currentStatus);
  });

  constructor() {
    this.loadInbox();
  }

  // -------------------------
  // API CALL
  // -------------------------
  protected loadInbox(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    const payload: CreditInboxFilters = {
      ...this.filters,
      pageNumber: this.currentPage(),
      pageSize: this.pageSize(),
    };

    this.creditService.getPendingInbox(payload).subscribe({
      next: (response: PaginatedResponse<CreditInboxItem>) => {
        this.inboxItems.set(response.items ?? []);
        this.totalItems.set(response.totalCount ?? 0);
        this.totalPages.set(Math.max(response.totalPages ?? 1, 1));

        this.currentPage.set(response.currentPage ?? this.currentPage());

        if (response.pageSize) {
          this.pageSize.set(response.pageSize);
        }

        this.isLoading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.inboxItems.set([]);
        this.totalItems.set(0);
        this.totalPages.set(1);
        this.isLoading.set(false);

        this.errorMessage.set(
          error.status === 0
            ? 'No se pudo conectar con el servidor.'
            : 'Error al cargar solicitudes.'
        );
      },
    });
  }

  // -------------------------
  // FILTER ACTIONS
  // -------------------------
  protected applyFilters(): void {
    this.currentPage.set(1);
    this.loadInbox();
  }

  protected resetFilters(): void {
    this.filters = {
      pageNumber: 1,
      pageSize: 10,
      sortBy: 'date',
      sortOrder: 'desc',
    };

    this.currentPage.set(1);
    this.loadInbox();
  }

  // -------------------------
  // PAGINATION
  // -------------------------
  protected setPage(page: number): void {
    if (this.isLoading()) return;

    if (page < 1 || page > this.totalPages()) return;

    this.currentPage.set(page);
    this.loadInbox();
  }

  protected setPageSize(size: number): void {
    this.pageSize.set(Number(size));
    this.currentPage.set(1);
    this.loadInbox();
  }

  // -------------------------
  // UI HELPERS
  // -------------------------
  protected formatDate(value: string | null): string {
    if (!value) return '-';

    const date = new Date(value);
    if (isNaN(date.getTime())) return value;

    return new Intl.DateTimeFormat('es-NI', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(date);
  }

  protected formatMoney(value: number | null): string {
    if (value === null || value === undefined) return '-';

    return new Intl.NumberFormat('es-NI', {
      style: 'currency',
      currency: 'NIO',
    }).format(value);
  }

  protected getStatusClass(status: string | null): string {
    if (!status) return 'bg-gray-200 text-gray-700';

    const normalized = status.toLowerCase();

    if (normalized === 'preaprobado') {
      return 'bg-blue-100 text-blue-700';
    }

    if (normalized === 'en validacion' || normalized === 'en_validacion') {
      return 'bg-amber-100 text-amber-700';
    }

    if (normalized === 'aprobado') {
      return 'bg-green-100 text-green-700';
    }

    if (normalized === 'rechazado') {
      return 'bg-red-100 text-red-700';
    }

    return 'bg-gray-100 text-gray-700';
  }

  protected openDetail(item: CreditInboxItem): void {
    this.selectedItem.set(item);
    this.selectedStatus.set('');
    this.decisionAmount.set(null);
    this.decisionObservations.set('');
    this.decisionError.set('');
    this.showDecisionModal.set(true);
  }

  protected closeDecisionModal(): void {
    this.showDecisionModal.set(false);
    this.selectedItem.set(null);
    this.decisionError.set('');
  }

  protected getCreditTypeClass(creditType: string | null): string {
    if (!creditType) return 'bg-gray-200 text-gray-700';

    const normalized = creditType.toLowerCase();

    if (normalized === 'nuevo') {
      return 'bg-blue-100 text-blue-700';
    }

    if (normalized === 'reactivación' || normalized === 'reactivacion') {
      return 'bg-purple-100 text-purple-700';
    }

    if (normalized === 'représtamo' || normalized === 'represtamo') {
      return 'bg-indigo-100 text-indigo-700';
    }

    return 'bg-gray-100 text-gray-700';
  }

  protected viewDetail(item: CreditInboxItem): void {
    this.selectedCreditDetail.set(item);
    this.selectedApplicationId.set(item.applicationId);
    this.currentSection.set('detail');
  }

  protected goBackToInbox(): void {
    this.currentSection.set('inbox');
    this.selectedApplicationId.set(null);
    this.selectedCreditDetail.set(null);
    this.loadInbox();
  }

  protected closeActionMenu(): void {
    this.activeActionMenuId.set(null);
  }

  protected processCredit(item: CreditInboxItem): void {
    this.closeActionMenu();
    this.selectedItem.set(item);
    this.decisionApproved.set(true);
    this.decisionAmount.set(null);
    this.decisionObservations.set('');
    this.showDecisionModal.set(true);
  }

  protected editCredit(item: CreditInboxItem): void {
    this.closeActionMenu();

    this.qualitativeEvaluationsForEdit.set(item.customerQualitativeEvaluations);

    this.assetsForEdit.set(item.customerAssets);

    if (item.qualitativeEvaluation) {
      this.selectedQualitativeEvaluationId.set(item.qualitativeEvaluation.qualitativeEvaluationId);
    }

    this.editingCredit.set(item);
    this.showEditModal.set(true);
  }

  protected closeEditModal(): void {
    this.showEditModal.set(false);
    this.editingCredit.set(null);
    this.editCreditStep.set('solicitud');
    this.loadInbox();
  }

  protected handleEditCreditSave(): void {
    this.closeEditModal();
    this.loadInbox();
  }

  protected setupClickOutsideListener(): void {
    if (typeof document !== 'undefined') {
      document.addEventListener('click', (event) => {
        const target = event.target as HTMLElement;
        const isActionButton = target.closest('.action-menu-button');

        if (!isActionButton && this.activeActionMenuId() !== null) {
          this.activeActionMenuId.set(null);
        }
      });
    }
  }

  protected toggleActionMenu(applicationId: number, event: MouseEvent): void {
    if (event) {
      event.stopPropagation();
    }

    if (this.activeActionMenuId() === applicationId) {
      this.activeActionMenuId.set(null);
      return;
    }

    const button = event.currentTarget as HTMLElement;
    const rect = button.getBoundingClientRect();

    const viewportWidth = window.innerWidth;
    const dropdownWidth = 192;
    let leftPosition = rect.right - dropdownWidth;

    if (leftPosition < 10) {
      leftPosition = rect.right - dropdownWidth + 10;
    }

    if (leftPosition + dropdownWidth > viewportWidth - 10) {
      leftPosition = viewportWidth - dropdownWidth - 10;
    }

    const position = {
      top: rect.bottom + window.scrollY + 4,
      left: leftPosition + window.scrollX
    };

    this.dropdownPosition.set(position);
    this.activeActionMenuId.set(applicationId);
  }

  protected getDropdownPosition(): { top: number; left: number } {
    return this.dropdownPosition();
  }

  protected submitDecisionWithStatus(): void {
    const item = this.selectedItem();
    const newStatus = this.selectedStatus();

    if (!item || !newStatus) return;

    // Validar monto si es aprobado
    if (newStatus === 'APROBADO' && !this.decisionAmount()) {
      this.decisionError.set('Debes ingresar el monto aprobado');
      return;
    }

    // Determinar si es aprobado basado en el nuevo estado
    const isApproved = newStatus === 'APROBADO';

    // Si no es aprobado, el monto aprobado es 0
    const amountApproved = isApproved ? (this.decisionAmount() ?? 0) : 0;

    const payload = {
      applicationId: item.applicationId,
      newStatus: newStatus,
      amountApproved: amountApproved,
      observations: this.decisionObservations() || null,
    };

    this.decisionLoading.set(true);
    this.decisionError.set('');

    this.creditService.processCreditRequest(payload).subscribe({
      next: () => {
        this.decisionLoading.set(false);
        this.closeDecisionModal();
        this.loadInbox();
      },
      error: (error: HttpErrorResponse) => {
        this.decisionLoading.set(false);
        this.decisionError.set(
          error.status === 0
            ? 'Sin conexión con el servidor'
            : 'No se pudo procesar la solicitud'
        );
      },
    });
  }

}
