import { Injectable } from '@angular/core';
import { ConfirmModal } from '../../Shared/confirm-modal/confirm-modal';

@Injectable({
    providedIn: 'root',
})
export class ConfirmService {
    private confirmModal: ConfirmModal | null = null;

    registerModal(modal: ConfirmModal): void {
        this.confirmModal = modal;
    }

    confirm(title: string, message: string, confirmText = 'Aceptar', cancelText = 'Cancelar'): Promise<boolean> {
        if (!this.confirmModal) {
            console.warn('ConfirmModal no registrado');
            return Promise.resolve(false);
        }
        return this.confirmModal.open(title, message, confirmText, cancelText);
    }
}