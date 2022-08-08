import { SanitizeHtmlPipe } from './safehtml.pipe';
import { DomSanitizer } from '@angular/platform-browser';

describe('SanitizeHtmlPipe', () => {
  let sanitized: DomSanitizer;
  const pipe = new SanitizeHtmlPipe(sanitized);
  it('create an instance', () => {
    expect(pipe).toBeTruthy();
  });
});
