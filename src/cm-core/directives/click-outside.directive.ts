import { Directive, ElementRef, EventEmitter, HostListener, Output } from '@angular/core';

@Directive({
  selector: '[clickOutside]',
  standalone: true,
})
export class ClickOutsideDirective {
  @Output() clickOutside = new EventEmitter<void>();

  constructor(private elementRef: ElementRef) {}

  @HostListener('document:click', ['$event'])
  public onClick(event: MouseEvent): void {
    const host = this.elementRef.nativeElement as HTMLElement;

    // Use composedPath() so the check is reliable even when the clicked node is detached from the
    // DOM during the same click (e.g. an @if inside the host swaps out the element that was clicked).
    // The composed path is captured at dispatch time and still includes the original ancestors,
    // whereas host.contains(target) would falsely report an outside click in that case.
    const path = event.composedPath?.();
    const clickedInside = path ? path.includes(host) : host.contains(event.target as Node);

    if (!clickedInside) {
      this.clickOutside.emit();
    }
  }
}