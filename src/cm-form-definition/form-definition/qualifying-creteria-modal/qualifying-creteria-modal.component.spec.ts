import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject, of, throwError } from 'rxjs';
import { QualifyingCreteriaModalComponent } from './qualifying-creteria-modal.component';
import { FocusService } from 'src/cm-services/core/focus.service';

describe('QualifyingCreteriaModalComponent', () => {
  let component: QualifyingCreteriaModalComponent;
  let fixture: ComponentFixture<QualifyingCreteriaModalComponent>;
  let focusService: jasmine.SpyObj<FocusService>;
  let modalService: jasmine.SpyObj<BsModalService>;

  beforeEach(async () => {
    focusService = jasmine.createSpyObj<FocusService>('FocusService', ['fetchQCData']);
    modalService = jasmine.createSpyObj<BsModalService>('BsModalService', ['hide']);

    await TestBed.configureTestingModule({
      declarations: [QualifyingCreteriaModalComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: FocusService, useValue: focusService },
        { provide: BsModalService, useValue: modalService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(QualifyingCreteriaModalComponent);
    component = fixture.componentInstance;
  });

  it('creates with the placeholder text and not yet loaded', () => {
    expect(component).toBeTruthy();
    expect(component.QCText).toBe('No text on file.');
    expect(component.isLoaded).toBeFalse();
  });

  describe('ngOnInit', () => {
    it('marks loaded immediately when there is no FocusID to fetch for', () => {
      component.FocusID = undefined;
      component.ngOnInit();
      expect(focusService.fetchQCData).not.toHaveBeenCalled();
      expect(component.isLoaded).toBeTrue();
    });

    it('fetches and shows the criteria text once it arrives', () => {
      focusService.fetchQCData.and.returnValue(of('The qualifying criteria text') as never);
      component.FocusID = 42;
      component.ngOnInit();
      expect(focusService.fetchQCData).toHaveBeenCalledWith(42);
      expect(component.QCText).toBe('The qualifying criteria text');
      expect(component.isLoaded).toBeTrue();
    });

    it('keeps the placeholder text when the response is empty', () => {
      focusService.fetchQCData.and.returnValue(of('') as never);
      component.FocusID = 42;
      component.ngOnInit();
      expect(component.QCText).toBe('No text on file.');
      expect(component.isLoaded).toBeTrue();
    });

    it('marks loaded even when the fetch errors', () => {
      focusService.fetchQCData.and.returnValue(throwError(() => new Error('boom')) as never);
      component.FocusID = 42;
      component.ngOnInit();
      expect(component.isLoaded).toBeTrue();
    });

    it('does not resolve synchronously before the observable emits', () => {
      const subject = new Subject<string>();
      focusService.fetchQCData.and.returnValue(subject.asObservable() as never);
      component.FocusID = 42;
      component.ngOnInit();
      expect(component.isLoaded).toBeFalse();
      subject.next('Text');
      expect(component.isLoaded).toBeTrue();
    });

    it('overrides the fetched text with the payer status message when set', () => {
      focusService.fetchQCData.and.returnValue(of('Fetched text') as never);
      component.FocusID = 42;
      component.payerStatus = true;
      component.message = 'Payer-specific message';
      component.ngOnInit();
      expect(component.QCText).toBe('Payer-specific message');
      expect(component.isLoaded).toBeTrue();
    });

    it('applies the payer status override even with no FocusID at all', () => {
      component.FocusID = undefined;
      component.payerStatus = true;
      component.message = 'Payer-specific message';
      component.ngOnInit();
      expect(component.QCText).toBe('Payer-specific message');
    });
  });

  // ── newline → <br/> (AB#1765031) ─────────────────────────────────────────────────────────────
  //
  // The body is bound with `[innerHTML]`, where a raw newline collapses to a single space: without
  // the conversion the criteria render as one unbroken line and stretch the content-sized modal to
  // its width cap. The stored line ending is not guaranteed, so all three forms must be handled.

  describe('multi-line criteria text', () => {
    const renderFetched = (text: string): string => {
      focusService.fetchQCData.and.returnValue(of(text) as never);
      component.FocusID = 42;
      component.ngOnInit();
      return component.QCText;
    };

    it('converts CRLF line endings to <br/>', () => {
      expect(renderFetched('Line one\r\nLine two\r\nLine three')).toBe('Line one<br/>Line two<br/>Line three');
    });

    it('converts bare LF line endings to <br/>', () => {
      expect(renderFetched('Line one\nLine two')).toBe('Line one<br/>Line two');
    });

    it('converts bare CR line endings to <br/>', () => {
      expect(renderFetched('Line one\rLine two')).toBe('Line one<br/>Line two');
    });

    it('treats a CRLF as one break, not two', () => {
      expect(renderFetched('A\r\nB')).not.toContain('<br/><br/>');
    });

    it('preserves a deliberate blank line as two consecutive breaks', () => {
      expect(renderFetched('A\r\n\r\nB')).toBe('A<br/><br/>B');
    });

    it('leaves single-line text untouched', () => {
      expect(renderFetched('The qualifying criteria text')).toBe('The qualifying criteria text');
    });

    it('does not run the conversion on the payer message, which arrives pre-formatted', () => {
      component.FocusID = 42;
      component.payerStatus = true;
      component.message = 'Payer\r\nmessage';
      component.ngOnInit();
      expect(component.QCText).toBe('Payer\r\nmessage');
      expect(focusService.fetchQCData).not.toHaveBeenCalled();
    });
  });

  describe('closeModal', () => {
    it('hides the modal', () => {
      component.closeModal();
      expect(modalService.hide).toHaveBeenCalled();
    });
  });
});
