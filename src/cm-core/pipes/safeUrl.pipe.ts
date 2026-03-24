import { Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

@Pipe({
  standalone: false, name: 'sanitizeUrl' })
export class SanitizeUrlPipe implements PipeTransform {
  constructor(private sanitized: DomSanitizer) {}
  /**
   * Sanitize trust Url tag from the string
   * @param value - String Value which need to be Sanitize Url tag
   * @returns - sanitized trust Url
   */
  transform(value: string) {
    return this.sanitized.bypassSecurityTrustResourceUrl(value);
  }
}
