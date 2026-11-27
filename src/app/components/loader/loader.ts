import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy, Component, effect, input, signal } from '@angular/core';
import '@dotlottie/player-component';

@Component({
  selector: 'app-loader',
  standalone: true,
  imports: [],
  templateUrl: './loader.html',
  styleUrl: './loader.css',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Loader {
  readonly active = input(false);
  readonly animationSrc = input('/assets/loader/Loading.lottie');
  protected readonly animationFailed = signal(false);

  constructor() {
    // Reset fallback state every time the loader opens.
    effect(() => {
      if (this.active()) {
        this.animationFailed.set(false);
      }
    });
  }

  protected onAnimationError(): void {
    this.animationFailed.set(true);
  }
}
