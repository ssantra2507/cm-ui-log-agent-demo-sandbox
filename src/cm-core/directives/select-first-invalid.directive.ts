import { Directive, ElementRef, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { isIOSDevice } from '../classes/utilities';

@Directive({
  selector: '[appSelectFirstInvalid]',
  standalone: true,
})
export class SelectFirstInvalidDirective implements OnChanges {
  @Input({ required: true }) appSelectFirstInvalid: boolean = false;
  @Input() delay: number = 0;
  @Output() appSelectFirstInvalidChange = new EventEmitter<boolean>();
  public isTabDevice: boolean = false;
  constructor(private elemRef: ElementRef) {
    this.isTabDevice = isIOSDevice();
  }

  ngOnChanges() {
    setTimeout(() => {
      if (this.appSelectFirstInvalid) {
        let isIFrame = false;
        let inValidField = this.elemRef?.nativeElement?.querySelector('form .form-icon-field-invalid');
        let nextInvalid = this.elemRef?.nativeElement?.querySelector('.grid-validation-section');
        if (inValidField?.tagName === 'TEXTAREA' && inValidField.style?.display === 'none') {
          inValidField = this.elemRef?.nativeElement?.querySelector(`iframe[id="${inValidField.id}_IF"]`);
          isIFrame = true;
        }
        if (nextInvalid?.tagName === 'SPAN') {
          nextInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
          let inputToFocus: HTMLElement | null = null;
          let parent = nextInvalid.parentElement;
          while (parent && !inputToFocus) {
            inputToFocus = parent.querySelector('input, textarea, select');
            parent = parent.parentElement;
          }
          // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
          if (inputToFocus) (inputToFocus as HTMLElement).focus();
        }
        if (isIFrame) {
          inValidField?.scrollIntoView(true);
          inValidField?.contentWindow?.focus();
        } else inValidField?.focus();
        this.appSelectFirstInvalidChange.emit(false);
      }
    }, this.delay);
  }
}
