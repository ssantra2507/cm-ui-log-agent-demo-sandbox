import { Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

@Pipe({
  standalone: false, name: 'sanitizeHtml' })
export class SanitizeHtmlPipe implements PipeTransform {
  constructor(private sanitized: DomSanitizer) {}
  /**
   * Sanitize trust html tag from the string
   * @param value - String Value which need to be Sanitize html tag
   * @returns - sanitized trust html
   */
  transform(value: string) {
    return this.sanitized.bypassSecurityTrustHtml(value);
  }
}
