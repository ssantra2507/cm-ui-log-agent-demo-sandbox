import { Directive, ElementRef, EventEmitter, Input, OnChanges, Output } from '@angular/core';

@Directive({
  selector: '[appSelectFirstInvalid]',
  standalone: true
})
export class SelectFirstInvalidDirective implements OnChanges {
  @Input({required: true}) appSelectFirstInvalid: boolean = false
  @Output() appSelectFirstInvalidChange = new EventEmitter<boolean>()
  constructor(private elemRef: ElementRef) { }

  ngOnChanges() {
    setTimeout(() => {
      if (this.appSelectFirstInvalid) {
        const inValidField: HTMLElement = this.elemRef?.nativeElement?.querySelector(
          'form .form-icon-field-invalid'
        );
        inValidField?.focus();
        this.appSelectFirstInvalidChange.emit(false);
      }
    })
  }
}
