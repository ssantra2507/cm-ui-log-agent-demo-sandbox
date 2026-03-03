import { Directive, ElementRef, HostListener } from '@angular/core';

@Directive({
  standalone: false,
  selector: '[appNumericOnly]',
})
export class NumericOnlyDirective {
  constructor(private el: ElementRef) {}

  @HostListener('input', ['$event']) onInputChange(): void {
    const inputElement = this.el.nativeElement as HTMLInputElement;
    let inputValue = inputElement?.value;

    // Remove all characters that are not digits
    inputValue = inputValue?.replace(/[^0-9]/g, '');

    // Enforce a maximum of 3 digits
    inputValue = inputValue?.substring(0, 3);

    // Update the input element's value
    inputElement.value = inputValue;
  }

  @HostListener('keydown', ['$event']) onKeyDown(event: KeyboardEvent): void {
    const inputElement = event?.target as HTMLInputElement;
    const inputValue = inputElement?.value;
    const keyCode = event?.keyCode;

    if (keyCode === 37 || keyCode === 39) {
      return;
    }
    // Allow only numeric keys, backspace, and delete keys
    if (
      (keyCode >= 48 && keyCode <= 57) || // Numeric keys
      (keyCode >= 96 && keyCode <= 105) || // Numpad keys
      keyCode === 8 || // Backspace
      keyCode === 46 // Delete
    ) {
      // If the input value is already "0", allow entry of any digit except "0"
      if (inputValue === '0' && keyCode >= 48 && keyCode <= 57) {
        return;
      }

      // Ensure the input value does not exceed 3 characters
      if (inputValue.length >= 3) {
        if (keyCode !== 8 && keyCode !== 46) {
          event.preventDefault(); // Prevent input if it's at the maximum length
        }
      }
    } else {
      event.preventDefault(); // Prevent all other keys
    }
  }
}
