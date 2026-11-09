import { afterRenderEffect, DestroyRef, Directive, ElementRef, inject, input, signal } from '@angular/core';

@Directive({
  selector: '[appTruncationCheck]',
  standalone: true,
  exportAs: 'truncation',
})
export class TruncationCheckDirective {
  /** The host's text: a change re-measures even when the host's size stays the same. */
  readonly appTruncationCheck = input<string>('');

  private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly isTruncated = signal(false);
  readonly truncated = this.isTruncated.asReadonly();

  constructor() {
    afterRenderEffect({
      read: () => {
        this.appTruncationCheck();
        this.measure();
      },
    });
    const observer = new ResizeObserver(() => this.measure());
    observer.observe(this.element);
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }

  private measure(): void {
    this.isTruncated.set(this.element.scrollWidth > this.element.clientWidth);
  }
}
