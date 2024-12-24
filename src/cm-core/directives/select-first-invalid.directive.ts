import { Directive, ElementRef, EventEmitter, Input, OnChanges, Output, Renderer2 } from '@angular/core';

@Directive({
  selector: '[appSelectFirstInvalid]',
  standalone: true,
})
export class SelectFirstInvalidDirective implements OnChanges {
  @Input({ required: true }) appSelectFirstInvalid: boolean = false;
  @Input() delay: number = 0;
  @Output() appSelectFirstInvalidChange = new EventEmitter<boolean>();
  constructor(private elemRef: ElementRef, public renderer: Renderer2) {}

  ngOnChanges() {
    setTimeout(() => {
      if (this.appSelectFirstInvalid) {
        let inValidField: HTMLElement = this.elemRef?.nativeElement?.querySelector('form .form-icon-field-invalid');
        if (inValidField?.firstElementChild) {
          inValidField = this.elemRef?.nativeElement
            ?.querySelector('.select-field-invalid')
            ?.firstElementChild?.firstElementChild?.lastElementChild?.getElementsByTagName('input')[0];
        }
        let radioBtn = this.elemRef.nativeElement.querySelectorAll('input[type="radio"]')[0];
        console.log('radioBtn', radioBtn);

        if (radioBtn && radioBtn.tagName === 'INPUT') {
          this.renderer.addClass(radioBtn, 'radio-invalid');
          radioBtn.focus();
        }
        inValidField?.focus();
        this.appSelectFirstInvalidChange.emit(false);
      }
    }, this.delay);
  }
}
