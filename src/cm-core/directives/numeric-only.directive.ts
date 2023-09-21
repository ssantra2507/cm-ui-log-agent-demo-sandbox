import { Directive, ElementRef, HostListener } from '@angular/core';

@Directive({
  selector: '[cmAppNumericOnly]',
})
export class NumericOnlyDirective {
  constructor(private el: ElementRef) {}

  @HostListener('input', ['$event']) onInputChange(event: Event): void {
    const inputElement = this.el.nativeElement as HTMLInputElement;
    const inputValue = inputElement.value;
    console.log('in directive');

    // Remove all characters that are not digits
    const numericValue = inputValue.replace(/[^0-9]/g, '');

    // Update the input element's value
    inputElement.value = numericValue;
  }
}
