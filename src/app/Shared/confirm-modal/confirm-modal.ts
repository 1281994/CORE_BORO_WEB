import { ChangeDetectionStrategy, Component, EventEmitter, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'app-confirm-modal',
    standalone: true,
    imports: [CommonModule],
    template: `
    @if (isOpen()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
        <div class="w-full max-w-md rounded-2xl bg-white shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden">
          
          <div class="bg-gradient-to-r from-slate-800 to-slate-700 px-6 py-4">
            <h2 class="text-xl font-bold text-white">{{ title() }}</h2>
          </div>
          
          <div class="p-6">
            <p class="text-slate-700">{{ message() }}</p>
          </div>
          
          <div class="flex gap-3 p-6 pt-0">
            <button
              (click)="onCancel()"
              class="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-all hover:bg-slate-50 active:scale-95">
              {{ cancelText() }}
            </button>
            <button
              (click)="onConfirm()"
              class="flex-1 rounded-xl bg-(--color-brand-default) px-4 py-2.5 text-sm font-bold text-white shadow-lg transition-all hover:opacity-90 active:scale-95">
              {{ confirmText() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmModal {
    protected readonly isOpen = signal(false);
    protected readonly title = signal('Confirmar');
    protected readonly message = signal('¿Estás seguro?');
    protected readonly confirmText = signal('Aceptar');
    protected readonly cancelText = signal('Cancelar');

    private resolveCallback: ((value: boolean) => void) | null = null;

    open(title: string, message: string, confirmText = 'Aceptar', cancelText = 'Cancelar'): Promise<boolean> {
        this.title.set(title);
        this.message.set(message);
        this.confirmText.set(confirmText);
        this.cancelText.set(cancelText);
        this.isOpen.set(true);

        return new Promise((resolve) => {
            this.resolveCallback = resolve;
        });
    }

    close(result: boolean): void {
        this.isOpen.set(false);
        if (this.resolveCallback) {
            this.resolveCallback(result);
            this.resolveCallback = null;
        }
    }

    onConfirm(): void {
        this.close(true);
    }

    onCancel(): void {
        this.close(false);
    }
}