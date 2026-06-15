import {
  AfterViewInit,
  Directive,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  NgZone,
  Output,
  Renderer2,
} from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';

@Directive({
  standalone: false, selector: '[appLongPress]' })
export class LongPressDirective implements AfterViewInit {
  @Output() longPress = new EventEmitter();
  @Output() clickOutside = new EventEmitter();
  @Output() hideTooltip = new EventEmitter();
  @Output() doubleClick = new EventEmitter();
  @Input() allowClick: boolean = false;
  @Input() isTextControl?: boolean = false;

  private _timeout: ReturnType<typeof setTimeout>;
  constructor(
    private elementRef: ElementRef,
    private utils: Utilities,
    private readonly zone: NgZone,
    private readonly renderer: Renderer2
  ) {}

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.renderer.listen(document, 'click', (event) => {
        if (!this.elementRef?.nativeElement?.contains(event.target)) {
          this.clickOutside.emit();
          this.hideTooltip.emit();
        }
      });
      this.renderer.listen(window, 'resize', () => {
        this.utils.setBsTooltipVisibility(true);
        this.hideTooltip.emit();
      });
      this.elementRef?.nativeElement?.addEventListener('mouseenter', () => {
        this.utils.setBsTooltipVisibility(true);
      });
      this.elementRef?.nativeElement?.addEventListener('mouseleave', () => {
        this.utils.setBsTooltipVisibility(true);
      });
      setTimeout(() => {
        const element = this.elementRef.nativeElement;
        if (element.offsetWidth < element.scrollWidth) {
          element.title = element.innerText;
        } else {
          element.title = '';
        }
      }, 1000);
    });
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
