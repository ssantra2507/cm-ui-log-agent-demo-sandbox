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
  /** The 1s title-measuring timer from `ngAfterViewInit`. */
  private _titleTimeout: ReturnType<typeof setTimeout>;
  /**
   * Unlisten functions for the `document` click and `window` resize listeners. `Renderer2.listen` on a
   * global target is not removed when the host is destroyed; the caller has to call the returned function.
   * Without that, `document` and `window` kept every destroyed host (and, through it, its whole view) alive,
   * and every later click ran the handler of every dead instance. A 1000-field Form Definition preview has
   * several hundred of these hosts, so each open/close leaked the whole preview.
   */
  private unlisteners: Array<() => void> = [];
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
        }),
        this.renderer.listen(window, 'resize', () => {
          this.utils.setBsTooltipVisibility(true);
          this.hideTooltip.emit();
        })
      );
      // Host listeners too go through `Renderer2.listen` so they are removed on destroy: as raw
      // `addEventListener` closures over `this`, a detached host (still referenced by anything) kept the
      // directive and its whole destroyed view alive.
      const host = this.elementRef?.nativeElement;
      if (host) {
        this.unlisteners.push(
          this.renderer.listen(host, 'mouseenter', () => this.utils.setBsTooltipVisibility(true)),
          this.renderer.listen(host, 'mouseleave', () => this.utils.setBsTooltipVisibility(true))
        );
      }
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
    this.unlisteners = [];
    clearTimeout(this._titleTimeout);
    clearTimeout(this._timeout);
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
