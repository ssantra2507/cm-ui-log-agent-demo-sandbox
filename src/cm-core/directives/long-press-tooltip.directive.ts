import {
  AfterViewInit,
  Directive,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  NgZone,
  OnDestroy,
  Output,
  Renderer2,
} from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';

@Directive({
  standalone: false, selector: '[appLongPress]' })
export class LongPressDirective implements AfterViewInit, OnDestroy {
  @Output() longPress = new EventEmitter();
  @Output() clickOutside = new EventEmitter();
  @Output() hideTooltip = new EventEmitter();
  @Output() doubleClick = new EventEmitter();
  @Input() allowClick: boolean = false;
  @Input() isTextControl?: boolean = false;

  private _timeout: ReturnType<typeof setTimeout>;
  private _titleTimeout: ReturnType<typeof setTimeout>;
  /** Teardown functions returned by `renderer.listen` on `document` / `window`. Unlike template and
   *  `@HostListener` bindings, Angular does not remove these when the directive is destroyed, and the global
   *  target then keeps the directive - and through it the whole host view - alive (AB#1799473). */
  private readonly unlisteners: (() => void)[] = [];
  constructor(
    private elementRef: ElementRef,
    private utils: Utilities,
    private readonly zone: NgZone,
    private readonly renderer: Renderer2
  ) {}

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.unlisteners.push(
        this.renderer.listen(document, 'click', (event) => {
          if (!this.elementRef?.nativeElement?.contains(event.target)) {
            this.clickOutside.emit();
            this.hideTooltip.emit();
          }
        })
      );
      this.unlisteners.push(
        this.renderer.listen(window, 'resize', () => {
          this.utils.setBsTooltipVisibility(true);
          this.hideTooltip.emit();
        })
      );
      this.elementRef?.nativeElement?.addEventListener('mouseenter', () => {
        this.utils.setBsTooltipVisibility(true);
      });
      this.elementRef?.nativeElement?.addEventListener('mouseleave', () => {
        this.utils.setBsTooltipVisibility(true);
      });
      this._titleTimeout = setTimeout(() => {
        const element = this.elementRef.nativeElement;
        if (element.offsetWidth < element.scrollWidth) {
          element.title = element.innerText;
        } else {
          element.title = '';
        }
      }, 1000);
    });
  }

  ngOnDestroy(): void {
    this.unlisteners.forEach((unlisten) => unlisten());
    this.unlisteners.length = 0;
    clearTimeout(this._timeout);
    clearTimeout(this._titleTimeout);
  }

  // listen to touch event and emit event after 1000 ms, for ipad
  @HostListener('touchstart', ['$event'])
  onTouchStart(event) {
    this._timeout = setTimeout(() => {
      const element = this.elementRef.nativeElement;
      if (this.isTextControl) {
        this.utils.setBsTooltipVisibility(false);
        this.longPress.emit();
      } else {
        if (element.offsetWidth < element.scrollWidth) {
          this.utils.setBsTooltipVisibility(false);
          this.longPress.emit();
        }
      }
    }, 1000);
    if (!this.isTextControl) {
      if (this.allowClick) {
        this.hideTooltip.emit();
      } else {
        event.preventDefault();
        event.stopPropagation();
      }
    }
  }

  // to determine if its a long press or a single click, for ipad
  @HostListener('touchend') onTouchEnd() {
    clearTimeout(this._timeout);
    this.hideTooltip.emit();
  }
}
