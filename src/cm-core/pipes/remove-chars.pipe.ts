import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  standalone: false,
  name: 'removeChars',
})
export class RemoveCharsPipe implements PipeTransform {
  /**
   * Remove the character from the string
   * @param value - String Value which need to be modified
   * @param charsToRemove - Characters which need to be removed
   * @returns - modified string
   */
  transform(value: string, charsToRemove: string): string {
    return value.replace(RegExp(`[${charsToRemove}]`, 'g'), '');
  }
}
