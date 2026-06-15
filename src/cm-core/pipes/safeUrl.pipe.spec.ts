import { DomSanitizer } from '@angular/platform-browser';
import { SanitizeUrlPipe } from './safeUrl.pipe';

describe('SanitizeUrlPipe', () => {
  let pipe: SanitizeUrlPipe;
  let sanitizerSpy: jasmine.SpyObj<DomSanitizer>;

  beforeEach(() => {
    sanitizerSpy = jasmine.createSpyObj('DomSanitizer', ['bypassSecurityTrustResourceUrl']);
    pipe = new SanitizeUrlPipe(sanitizerSpy);
  });

  it('should create an instance', () => {
    expect(pipe).toBeTruthy();
  });

  it('should call bypassSecurityTrustResourceUrl with the provided value', () => {
    const testUrl = 'https://example.com/resource';
    sanitizerSpy.bypassSecurityTrustResourceUrl.and.returnValue('trusted:' + testUrl);

    const result = pipe.transform(testUrl);

    expect(sanitizerSpy.bypassSecurityTrustResourceUrl).toHaveBeenCalledWith(testUrl);
    expect(result).toBe('trusted:' + testUrl);
  });

  it('should handle an empty string', () => {
    sanitizerSpy.bypassSecurityTrustResourceUrl.and.returnValue('trusted:');

    const result = pipe.transform('');

    expect(sanitizerSpy.bypassSecurityTrustResourceUrl).toHaveBeenCalledWith('');
    expect(result).toBe('trusted:');
  });

  it('should handle a URL with special characters', () => {
    const specialUrl = 'https://example.com/path?q=hello&name=world#section';
    const trustedValue = { changingThisBreaksApplicationSecurity: specialUrl };
    sanitizerSpy.bypassSecurityTrustResourceUrl.and.returnValue(trustedValue);

    const result = pipe.transform(specialUrl);

    expect(sanitizerSpy.bypassSecurityTrustResourceUrl).toHaveBeenCalledWith(specialUrl);
    expect(result).toBe(trustedValue);
  });

  it('should handle a blob URL', () => {
    const blobUrl = 'blob:https://example.com/some-guid';
    const trustedValue = { changingThisBreaksApplicationSecurity: blobUrl };
    sanitizerSpy.bypassSecurityTrustResourceUrl.and.returnValue(trustedValue);

    const result = pipe.transform(blobUrl);

    expect(sanitizerSpy.bypassSecurityTrustResourceUrl).toHaveBeenCalledOnceWith(blobUrl);
    expect(result).toBe(trustedValue);
  });
});
