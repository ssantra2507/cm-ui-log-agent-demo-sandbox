import { DomSanitizer } from '@angular/platform-browser';
import { SanitizeUrlPipe } from './safeUrl.pipe';

describe('SanitizeUrlPipe', () => {
  let sanitized: DomSanitizer;
  const pipe = new SanitizeUrlPipe(sanitized);
  it('create an instance', () => {
    expect(pipe).toBeTruthy();
  });
});
