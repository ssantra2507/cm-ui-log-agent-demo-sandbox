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
        if (inValidField?.tagName === 'TEXTAREA' && inValidField.style?.display === 'none') {
          inValidField = this.elemRef?.nativeElement?.querySelector(`iframe[id="${inValidField.id}_IF"]`);
          isIFrame = true;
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
