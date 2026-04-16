import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SecurityContext, NO_ERRORS_SCHEMA } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { SpecialinstructionsComponent } from './specialinstructions.component';

describe('SpecialinstructionsComponent', () => {
  let component: SpecialinstructionsComponent;
  let fixture: ComponentFixture<SpecialinstructionsComponent>;

  const modalRefMock = {
    hide: jasmine.createSpy('hide'),
  };

  const sanitizerMock = {
    sanitize: jasmine.createSpy('sanitize').and.callFake((_ctx: SecurityContext, value: string) => value),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [SpecialinstructionsComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRefMock },
        { provide: DomSanitizer, useValue: sanitizerMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(SpecialinstructionsComponent);
    component = fixture.componentInstance;

    modalRefMock.hide.calls.reset();
    sanitizerMock.sanitize.calls.reset();
  });

  describe('INITIAL STATE', () => {
    it('should create with default property values', () => {
      expect(component).toBeTruthy();
      expect(component.title).toBe('');
      expect(component.titlePrefix).toBe('');
      expect(component.formclosed).toBeNull();
      expect(component.textContent).toBe('');
    });
  });

  describe('ngOnInit', () => {
    it('should execute without error', () => {
      expect(() => component.ngOnInit()).not.toThrow();
    });
  });

  describe('close', () => {
    it('should set formclosed to true and hide the modal', () => {
      component.close();

      expect(component.formclosed).toBeTrue();
      expect(modalRefMock.hide).toHaveBeenCalledTimes(1);
    });
  });

  describe('sanitizeHTML', () => {
    it('should sanitize HTML content using SecurityContext.HTML and return the result', () => {
      const htmlData = '<b>Test</b>';
      sanitizerMock.sanitize.and.returnValue('sanitized');
      const result = component.sanitizeHTML(htmlData);

      expect(sanitizerMock.sanitize).toHaveBeenCalledWith(SecurityContext.HTML, htmlData);
      expect(result).toBe('sanitized');
    });

    it('should handle null and undefined input', () => {
      sanitizerMock.sanitize.and.returnValue(null);

      expect(component.sanitizeHTML(null)).toBeNull();
      expect(sanitizerMock.sanitize).toHaveBeenCalledWith(SecurityContext.HTML, null);

      sanitizerMock.sanitize.calls.reset();

      expect(component.sanitizeHTML(undefined)).toBeNull();
      expect(sanitizerMock.sanitize).toHaveBeenCalledWith(SecurityContext.HTML, undefined);
    });
  });

  describe('TEMPLATE INTERACTIONS', () => {
    it('should render titlePrefix and title in the template', () => {
      component.titlePrefix = 'Special Instructions:';
      component.title = 'Patient Notes';
      fixture.detectChanges();

      const header = fixture.nativeElement.querySelector('.modal-header');
      const subtitle = fixture.nativeElement.querySelector('.modal-subtitle');

      expect(header.textContent).toContain('Special Instructions:');
      expect(subtitle.textContent).toContain('Patient Notes');
    });

    it('should render sanitized textContent via innerHTML', () => {
      sanitizerMock.sanitize.and.returnValue('Safe content');
      component.textContent = '<b>Safe content</b>';
      fixture.detectChanges();

      const contentDiv = fixture.nativeElement.querySelector('.special-content-text');
      expect(contentDiv.innerHTML).toContain('Safe content');
    });

    it('should call close() when close icon is clicked', () => {
      spyOn(component, 'close');
      fixture.detectChanges();

      const closeIcon = fixture.nativeElement.querySelector('sympl-icon[name="si-x"]');
      closeIcon.click();

      expect(component.close).toHaveBeenCalled();
    });

    it('should call close() when Close button is clicked', () => {
      spyOn(component, 'close');
      fixture.detectChanges();

      const closeButton = fixture.nativeElement.querySelector('sympl-primary-button[text="Close"]');
      closeButton.click();

      expect(component.close).toHaveBeenCalled();
    });
  });
});
