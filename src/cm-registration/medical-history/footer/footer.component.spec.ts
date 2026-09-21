import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { MedicalHistoryFooterComponent } from './footer.component';

describe('MedicalHistoryFooterComponent', () => {
  let component: MedicalHistoryFooterComponent;
  let fixture: ComponentFixture<MedicalHistoryFooterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MedicalHistoryFooterComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(MedicalHistoryFooterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    // isInquiry has no default value assigned on the class
    it('should have isInquiry undefined by default', () => {
      expect(component.isInquiry).toBeUndefined();
    });

    // disabledStatus defaults to false so the footer buttons are enabled on first render
    it('should have disabledStatus default to false', () => {
      expect(component.disabledStatus).toBeFalse();
    });

    // cptCopyright has no default value assigned on the class
    it('should have cptCopyright undefined by default', () => {
      expect(component.cptCopyright).toBeUndefined();
    });

    // saveCallback is initialized as an EventEmitter on the class
    it('should have saveCallback as EventEmitter', () => {
      expect(component.saveCallback).toBeDefined();
    });

    // cancelCallback is initialized as an EventEmitter on the class
    it('should have cancelCallback as EventEmitter', () => {
      expect(component.cancelCallback).toBeDefined();
    });
  });

  describe('INPUTS', () => {
    // isInquiry @Input can be toggled true (PMHI inquiry mode)
    it('should accept isInquiry true', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });

    // isInquiry @Input can be toggled false (PMHE entry mode)
    it('should accept isInquiry false', () => {
      component.isInquiry = false;
      expect(component.isInquiry).toBeFalse();
    });

    // disabledStatus @Input can be set true while a save is in flight
    it('should accept disabledStatus true', () => {
      component.disabledStatus = true;
      expect(component.disabledStatus).toBeTrue();
    });

    // disabledStatus @Input can be reset false once the save completes
    it('should accept disabledStatus false', () => {
      component.disabledStatus = true;
      component.disabledStatus = false;
      expect(component.disabledStatus).toBeFalse();
    });

    // cptCopyright @Input carries the CPT/AMA notice HTML for PMHE (divergence row 14)
    it('should accept cptCopyright html string', () => {
      const html = '<div>CPT copyright 2025</div>';
      component.cptCopyright = html;
      expect(component.cptCopyright).toBe(html);
    });

    // cptCopyright @Input can be null - PMHI never shows the notice
    it('should accept cptCopyright as null', () => {
      component.cptCopyright = null;
      expect(component.cptCopyright).toBeNull();
    });
  });

  describe('saveForm', () => {
    // saveForm(true) is the Save & close button's click handler
    it('should emit saveCallback with true when action is true (save and close)', () => {
      const emitSpy = spyOn(component.saveCallback, 'emit');
      component.saveForm(true);
      expect(emitSpy).toHaveBeenCalledWith(true);
    });

    // saveForm(false) is the Save button's click handler
    it('should emit saveCallback with false when action is false (save only)', () => {
      const emitSpy = spyOn(component.saveCallback, 'emit');
      component.saveForm(false);
      expect(emitSpy).toHaveBeenCalledWith(false);
    });
  });

  describe('cancelForm', () => {
    // cancelForm is the Cancel / Close button's click handler
    it('should emit cancelCallback when called', () => {
      const emitSpy = spyOn(component.cancelCallback, 'emit');
      component.cancelForm();
      expect(emitSpy).toHaveBeenCalled();
    });
  });
});
