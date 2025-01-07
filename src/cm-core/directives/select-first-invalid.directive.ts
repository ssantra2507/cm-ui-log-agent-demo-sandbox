import { Directive, ElementRef, EventEmitter, Input, OnChanges, Output } from '@angular/core';

@Directive({
  selector: '[appSelectFirstInvalid]',
  standalone: true,
})
export class SelectFirstInvalidDirective implements OnChanges {
  @Input({ required: true }) appSelectFirstInvalid: boolean = false;
  @Input() delay: number = 0;
  @Output() appSelectFirstInvalidChange = new EventEmitter<boolean>();
  constructor(private elemRef: ElementRef) {}

  ngOnChanges() {
    setTimeout(() => {
      if (this.appSelectFirstInvalid) {
        let inValidField: HTMLElement = this.elemRef?.nativeElement?.querySelector('form .form-icon-field-invalid');
        if (inValidField?.firstElementChild) {
          inValidField = this.elemRef?.nativeElement
            ?.querySelector('.select-field-invalid')
            ?.firstElementChild?.firstElementChild?.lastElementChild?.getElementsByTagName('input')[0];
        }
        if(!inValidField) {
          inValidField = this.elemRef?.nativeElement?.querySelector('.radio-invalid');
        }
        inValidField?.focus();
        this.appSelectFirstInvalidChange.emit(false);
      }
    }, this.delay);
  }
}
