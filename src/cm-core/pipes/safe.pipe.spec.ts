import { TestBed } from '@angular/core/testing';
import { DomSanitizer } from '@angular/platform-browser';
import { SafePipe } from './safe.pipe';

describe('SafePipe', () => {
  let pipe: SafePipe;
  let sanitizer: DomSanitizer;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [SafePipe],
    });
    sanitizer = TestBed.inject(DomSanitizer);
    pipe = TestBed.inject(SafePipe);
  });

  it('should create the pipe', () => {
    expect(pipe).toBeTruthy();
  });

  it('should call bypassSecurityTrustResourceUrl with the provided URL', () => {
    const url = 'http://doc-viewer?encodedFilePath=some/path.docx';
    spyOn(sanitizer, 'bypassSecurityTrustResourceUrl').and.callThrough();

    pipe.transform(url);

    expect(sanitizer.bypassSecurityTrustResourceUrl).toHaveBeenCalledWith(url);
  });

  it('should return the SafeResourceUrl produced by the sanitizer', () => {
    const url = 'http://doc-viewer?encodedFilePath=some/path.docx';
    const expected = sanitizer.bypassSecurityTrustResourceUrl(url);

    const result = pipe.transform(url);

    expect(result).toEqual(expected);
  });

  it('should handle an empty string without throwing', () => {
    expect(() => pipe.transform('')).not.toThrow();
  });

  it('should return a SafeResourceUrl for an empty string', () => {
    const expected = sanitizer.bypassSecurityTrustResourceUrl('');
    expect(pipe.transform('')).toEqual(expected);
  });

  it('should handle a URL with special characters', () => {
    const url = 'http://host/?path=a%7C%7Cb&name=My%20Report';
    spyOn(sanitizer, 'bypassSecurityTrustResourceUrl').and.callThrough();

    pipe.transform(url);

    expect(sanitizer.bypassSecurityTrustResourceUrl).toHaveBeenCalledWith(url);
  });
});
