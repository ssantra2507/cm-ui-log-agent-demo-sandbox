import { Directive, ElementRef, EventEmitter, Input, OnChanges, Output } from '@angular/core';

@Directive({
  selector: '[appSelectFirstInvalid]',
  standalone: true
})
export class SelectFirstInvalidDirective implements OnChanges {
  @Input({required: true}) appSelectFirstInvalid: boolean = false
  @Input() delay: number = 0
  @Output() appSelectFirstInvalidChange = new EventEmitter<boolean>()
  constructor(private elemRef: ElementRef) { }

  ngOnChanges() {
    setTimeout(() => {
      if (this.appSelectFirstInvalid) {
        let isIFrame = false;
        let inValidField = this.elemRef?.nativeElement?.querySelector(
          'form .form-icon-field-invalid'
        );
        if(inValidField?.tagName === 'TEXTAREA' && inValidField.style?.display === 'none') {
          inValidField = this.elemRef?.nativeElement?.querySelector(`iframe[id="${inValidField.id}_IF"]`)
          isIFrame = true
          console.log(inValidField)
        }
        if (isIFrame) {
          inValidField?.scrollIntoView(true);
          inValidField?.contentWindow?.focus();
        }
        else inValidField?.focus();
        this.appSelectFirstInvalidChange.emit(false);
      }
    }, this.delay)
  }
}
