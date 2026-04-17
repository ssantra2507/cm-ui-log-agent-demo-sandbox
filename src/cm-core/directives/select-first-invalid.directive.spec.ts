import { fakeAsync, tick } from '@angular/core/testing';
import { ElementRef } from '@angular/core';
import { SelectFirstInvalidDirective } from './select-first-invalid.directive';

describe('SelectFirstInvalidDirective', () => {
  let directive: SelectFirstInvalidDirective;
  let mockElemRef: ElementRef;

  beforeEach(() => {
    mockElemRef = {
      nativeElement: {
        querySelector: jasmine.createSpy('querySelector').and.returnValue(null),
      },
    } as unknown as ElementRef;

    directive = new SelectFirstInvalidDirective(mockElemRef);
  });

  it('should create an instance', () => {
    expect(directive).toBeTruthy();
  });

  it('should have isTabDevice set based on device detection', () => {
    // On Chrome Headless test runner this will be false
    expect(typeof directive.isTabDevice).toBe('boolean');
  });

  describe('ngOnChanges', () => {
    it('should not emit when appSelectFirstInvalid is false', fakeAsync(() => {
      directive.appSelectFirstInvalid = false;
      spyOn(directive.appSelectFirstInvalidChange, 'emit');

      directive.ngOnChanges();
      tick();

      expect(directive.appSelectFirstInvalidChange.emit).not.toHaveBeenCalled();
    }));

    it('should emit false when appSelectFirstInvalid is true', fakeAsync(() => {
      directive.appSelectFirstInvalid = true;
      spyOn(directive.appSelectFirstInvalidChange, 'emit');

      directive.ngOnChanges();
      tick();

      expect(directive.appSelectFirstInvalidChange.emit).toHaveBeenCalledWith(false);
    }));

    it('should focus on inValidField when found and not an iframe', fakeAsync(() => {
      const mockInvalidField = {
        tagName: 'INPUT',
        focus: jasmine.createSpy('focus'),
        style: {},
      };
      mockElemRef.nativeElement.querySelector = jasmine.createSpy('querySelector').and.callFake((selector: string) => {
        if (selector === 'form .form-icon-field-invalid') return mockInvalidField;
        return null;
      });

      directive.appSelectFirstInvalid = true;
      spyOn(directive.appSelectFirstInvalidChange, 'emit');

      directive.ngOnChanges();
      tick();

      expect(mockInvalidField.focus).toHaveBeenCalled();
      expect(directive.appSelectFirstInvalidChange.emit).toHaveBeenCalledWith(false);
    }));

    it('should handle hidden TEXTAREA and switch to iframe', fakeAsync(() => {
      const mockTextarea = {
        tagName: 'TEXTAREA',
        id: 'myTextArea',
        style: { display: 'none' },
        focus: jasmine.createSpy('focus'),
      };
      const mockIframe = {
        scrollIntoView: jasmine.createSpy('scrollIntoView'),
        contentWindow: { focus: jasmine.createSpy('focus') },
      };

      mockElemRef.nativeElement.querySelector = jasmine.createSpy('querySelector').and.callFake((selector: string) => {
        if (selector === 'form .form-icon-field-invalid') return mockTextarea;
        if (selector === 'iframe[id="myTextArea_IF"]') return mockIframe;
        return null;
      });

      directive.appSelectFirstInvalid = true;
      spyOn(directive.appSelectFirstInvalidChange, 'emit');

      directive.ngOnChanges();
      tick();

      expect(mockIframe.scrollIntoView).toHaveBeenCalledWith(true);
      expect(mockIframe.contentWindow.focus).toHaveBeenCalled();
      expect(directive.appSelectFirstInvalidChange.emit).toHaveBeenCalledWith(false);
    }));

    it('should handle TEXTAREA that is visible (not hidden)', fakeAsync(() => {
      const mockTextarea = {
        tagName: 'TEXTAREA',
        id: 'myTextArea',
        style: { display: 'block' },
        focus: jasmine.createSpy('focus'),
      };

      mockElemRef.nativeElement.querySelector = jasmine.createSpy('querySelector').and.callFake((selector: string) => {
        if (selector === 'form .form-icon-field-invalid') return mockTextarea;
        return null;
      });

      directive.appSelectFirstInvalid = true;
      spyOn(directive.appSelectFirstInvalidChange, 'emit');

      directive.ngOnChanges();
      tick();

      // Should not be treated as iframe, should focus directly
      expect(mockTextarea.focus).toHaveBeenCalled();
    }));

    it('should handle grid-validation-section SPAN and scroll/focus', fakeAsync(() => {
      const mockInput = {
        focus: jasmine.createSpy('focus'),
      };
      const mockParent = {
        querySelector: jasmine.createSpy('querySelector').and.returnValue(mockInput),
        parentElement: null,
      };
      const mockSpan = {
        tagName: 'SPAN',
        scrollIntoView: jasmine.createSpy('scrollIntoView'),
        parentElement: mockParent,
      };

      mockElemRef.nativeElement.querySelector = jasmine.createSpy('querySelector').and.callFake((selector: string) => {
        if (selector === '.grid-validation-section') return mockSpan;
        return null;
      });

      directive.appSelectFirstInvalid = true;
      spyOn(directive.appSelectFirstInvalidChange, 'emit');

      directive.ngOnChanges();
      tick();

      expect(mockSpan.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
      expect(mockInput.focus).toHaveBeenCalled();
    }));

    it('should traverse parents to find input for grid-validation-section', fakeAsync(() => {
      const mockInput = {
        focus: jasmine.createSpy('focus'),
      };
      const grandParent = {
        querySelector: jasmine.createSpy('querySelector').and.returnValue(mockInput),
        parentElement: null,
      };
      const parent = {
        querySelector: jasmine.createSpy('querySelector').and.returnValue(null),
        parentElement: grandParent,
      };
      const mockSpan = {
        tagName: 'SPAN',
        scrollIntoView: jasmine.createSpy('scrollIntoView'),
        parentElement: parent,
      };

      mockElemRef.nativeElement.querySelector = jasmine.createSpy('querySelector').and.callFake((selector: string) => {
        if (selector === '.grid-validation-section') return mockSpan;
        return null;
      });

      directive.appSelectFirstInvalid = true;
      spyOn(directive.appSelectFirstInvalidChange, 'emit');

      directive.ngOnChanges();
      tick();

      expect(mockSpan.scrollIntoView).toHaveBeenCalled();
      expect(mockInput.focus).toHaveBeenCalled();
    }));

    it('should handle grid-validation-section SPAN with no focusable input found', fakeAsync(() => {
      const mockParent = {
        querySelector: jasmine.createSpy('querySelector').and.returnValue(null),
        parentElement: null,
      };
      const mockSpan = {
        tagName: 'SPAN',
        scrollIntoView: jasmine.createSpy('scrollIntoView'),
        parentElement: mockParent,
      };

      mockElemRef.nativeElement.querySelector = jasmine.createSpy('querySelector').and.callFake((selector: string) => {
        if (selector === '.grid-validation-section') return mockSpan;
        return null;
      });

      directive.appSelectFirstInvalid = true;
      spyOn(directive.appSelectFirstInvalidChange, 'emit');

      directive.ngOnChanges();
      tick();

      expect(mockSpan.scrollIntoView).toHaveBeenCalled();
      expect(directive.appSelectFirstInvalidChange.emit).toHaveBeenCalledWith(false);
    }));

    it('should handle grid-validation-section that is not a SPAN', fakeAsync(() => {
      const mockDiv = {
        tagName: 'DIV',
        scrollIntoView: jasmine.createSpy('scrollIntoView'),
      };

      mockElemRef.nativeElement.querySelector = jasmine.createSpy('querySelector').and.callFake((selector: string) => {
        if (selector === '.grid-validation-section') return mockDiv;
        return null;
      });

      directive.appSelectFirstInvalid = true;
      spyOn(directive.appSelectFirstInvalidChange, 'emit');

      directive.ngOnChanges();
      tick();

      expect(mockDiv.scrollIntoView).not.toHaveBeenCalled();
    }));

    it('should respect delay input', fakeAsync(() => {
      directive.delay = 500;
      directive.appSelectFirstInvalid = true;
      spyOn(directive.appSelectFirstInvalidChange, 'emit');

      directive.ngOnChanges();
      tick(400);
      expect(directive.appSelectFirstInvalidChange.emit).not.toHaveBeenCalled();

      tick(100);
      expect(directive.appSelectFirstInvalidChange.emit).toHaveBeenCalledWith(false);
    }));

    it('should handle null inValidField gracefully', fakeAsync(() => {
      mockElemRef.nativeElement.querySelector = jasmine.createSpy('querySelector').and.returnValue(null);

      directive.appSelectFirstInvalid = true;
      spyOn(directive.appSelectFirstInvalidChange, 'emit');

      directive.ngOnChanges();
      tick();

      expect(directive.appSelectFirstInvalidChange.emit).toHaveBeenCalledWith(false);
    }));
  });
});
