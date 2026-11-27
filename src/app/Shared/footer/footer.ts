import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

type FooterVariant = 'home' | 'login';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [],
  templateUrl: './footer.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppFooter {
  readonly variant = input<FooterVariant>('home');
  readonly text = input("© Microfinanciera B'ORO-Todos los derechos reservados");

  protected readonly footerClass = computed(() => {
    if (this.variant() === 'login') {
      return 'absolute bottom-0 left-0 right-0 flex min-h-10 items-center justify-center bg-(--color-secondary-brand) px-4 py-2 text-center text-xs leading-[1.4] text-(--color-secondary-brand-text) sm:h-10 sm:px-6 sm:py-0 sm:text-sm';
    }

    return 'flex h-10 items-center justify-center bg-(--color-bg-section) px-6 text-center text-sm leading-[1.4] text-(--color-text-secondary)';
  });
}
