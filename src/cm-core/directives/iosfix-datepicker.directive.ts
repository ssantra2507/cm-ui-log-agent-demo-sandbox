import { Directive, OnDestroy, Optional } from '@angular/core';
import { BsDatepickerDirective } from 'ngx-bootstrap/datepicker';
import { Subscription } from 'rxjs';

// eslint-disable-next-line @angular-eslint/directive-selector
@Directive({
  standalone: false, selector: '[iosFixes]' })
export class IosFixesDirective implements OnDestroy {
  private subscription: Subscription;

  constructor(@Optional() bsDatepicker: BsDatepickerDirective) {
    const isIos =
      navigator.platform &&
      (/iPad|iPhone|iPod/.test(navigator.platform) ||
        (navigator?.platform === 'MacIntel' && navigator?.maxTouchPoints > 1));
    if (isIos && bsDatepicker) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      this.subscription = bsDatepicker.onShown.subscribe((event: any) => {
        const dayHoverHandler = event.dayHoverHandler;
        const hoverWrapper = (hoverEvent) => {
          const { cell, isHovered } = hoverEvent;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          let picker = bsDatepicker as any;

          if (isHovered && picker._datepickerRef) {
            picker._datepickerRef.instance.daySelectHandler(cell);
          }

          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          return dayHoverHandler ? dayHoverHandler(hoverEvent) : null;
        };
        event.dayHoverHandler = hoverWrapper;
      });
    }
  }

  ngOnDestroy(): void {
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
  }
}
