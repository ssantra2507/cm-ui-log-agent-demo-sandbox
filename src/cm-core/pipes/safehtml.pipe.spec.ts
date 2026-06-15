import { DomSanitizer } from '@angular/platform-browser';
import { SanitizeHtmlPipe } from './safehtml.pipe';

describe('SanitizeHtmlPipe', () => {
  let pipe: SanitizeHtmlPipe;
  let sanitizerSpy: jasmine.SpyObj<DomSanitizer>;

  beforeEach(() => {
    sanitizerSpy = jasmine.createSpyObj('DomSanitizer', ['bypassSecurityTrustHtml']);
    pipe = new SanitizeHtmlPipe(sanitizerSpy);
  });

  it('should create an instance', () => {
    expect(pipe).toBeTruthy();
  });

  it('should call bypassSecurityTrustHtml with the provided value', () => {
    const testHtml = '<b>bold text</b>';
    sanitizerSpy.bypassSecurityTrustHtml.and.returnValue('trusted:' + testHtml);

    const result = pipe.transform(testHtml);

    expect(sanitizerSpy.bypassSecurityTrustHtml).toHaveBeenCalledWith(testHtml);
    expect(result).toBe('trusted:' + testHtml);
  });

  it('should handle an empty string', () => {
    sanitizerSpy.bypassSecurityTrustHtml.and.returnValue('trusted:');

    const result = pipe.transform('');

    expect(sanitizerSpy.bypassSecurityTrustHtml).toHaveBeenCalledWith('');
    expect(result).toBe('trusted:');
  });

  it('should handle HTML with script tags', () => {
    const scriptHtml = '<script>alert("xss")</script>';
    const trustedValue = { changingThisBreaksApplicationSecurity: scriptHtml };
    sanitizerSpy.bypassSecurityTrustHtml.and.returnValue(trustedValue);

    const result = pipe.transform(scriptHtml);

    expect(sanitizerSpy.bypassSecurityTrustHtml).toHaveBeenCalledWith(scriptHtml);
    expect(result).toBe(trustedValue);
  });

  it('should handle HTML with nested elements', () => {
    const nestedHtml = '<div><p>Hello <strong>World</strong></p></div>';
    const trustedValue = { changingThisBreaksApplicationSecurity: nestedHtml };
    sanitizerSpy.bypassSecurityTrustHtml.and.returnValue(trustedValue);

    const result = pipe.transform(nestedHtml);

    expect(sanitizerSpy.bypassSecurityTrustHtml).toHaveBeenCalledOnceWith(nestedHtml);
    expect(result).toBe(trustedValue);
  });
});
