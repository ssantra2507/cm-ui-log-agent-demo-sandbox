import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FooterComponent } from './footer.component';

describe('FooterComponent', () => {
  let component: FooterComponent;
  let fixture: ComponentFixture<FooterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FooterComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(FooterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have isInquiry undefined by default', () => {
      expect(component.isInquiry).toBeUndefined();
    });

    it('should have disabledStatus default to false', () => {
      expect(component.disabledStatus).toBeFalse();
    });

    it('should have concurrentSaveCallback as EventEmitter', () => {
      expect(component.concurrentSaveCallback).toBeDefined();
    });

    it('should have cancelCallback as EventEmitter', () => {
      expect(component.cancelCallback).toBeDefined();
    });
  });

  describe('INPUTS', () => {
    it('should accept isInquiry true', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });

    it('should accept isInquiry false', () => {
      component.isInquiry = false;
      expect(component.isInquiry).toBeFalse();
    });

    it('should accept disabledStatus true', () => {
      component.disabledStatus = true;
      expect(component.disabledStatus).toBeTrue();
    });
  });

  describe('concurrentReviewSave', () => {
    it('should emit concurrentSaveCallback with true when action is true (save and close)', () => {
      const emitSpy = spyOn(component.concurrentSaveCallback, 'emit');
      component.concurrentReviewSave(true);
      expect(emitSpy).toHaveBeenCalledWith(true);
    });

    it('should emit concurrentSaveCallback with false when action is false (save only)', () => {
      const emitSpy = spyOn(component.concurrentSaveCallback, 'emit');
      component.concurrentReviewSave(false);
      expect(emitSpy).toHaveBeenCalledWith(false);
    });
  });

  describe('cancelForm', () => {
    it('should emit cancelCallback when called', () => {
      const emitSpy = spyOn(component.cancelCallback, 'emit');
      component.cancelForm();
      expect(emitSpy).toHaveBeenCalled();
    });
  });
});
