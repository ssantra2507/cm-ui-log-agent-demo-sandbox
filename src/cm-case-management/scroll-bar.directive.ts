import { AfterViewInit, Directive, ElementRef, OnDestroy } from '@angular/core';
import { Subscription, delay, fromEvent } from 'rxjs';

@Directive({
  // eslint-disable-next-line @angular-eslint/directive-selector
  selector: '[cmAppScrollBar]',
  standalone: true,
  exportAs: 'customScrollBarDirective',
})
export class ScrollBarDirective implements AfterViewInit, OnDestroy {
  public isScrollEnabled = false;
  private onClickSubscription: Subscription;

  constructor(private eleRef: ElementRef) {}

  ngAfterViewInit() {
    this.checkScrollBar();
  }

  public checkScrollBar() {
    if (this.eleRef?.nativeElement) {
      this.onClickSubscription = fromEvent(this.eleRef.nativeElement, 'click')
        .pipe(delay(0))
        .subscribe(() => {
          if (this.eleRef.nativeElement.scrollHeight > this.eleRef.nativeElement.clientHeight) {
            this.isScrollEnabled = true;
          } else {
            this.isScrollEnabled = false;
          }
        });
    }
  }

  ngOnDestroy() {
    this.onClickSubscription.unsubscribe();
  }
}
