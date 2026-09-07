import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MissingDataScanComponent } from './missing-data-scan.component';

describe('MissingDataScanComponent', () => {
  let component: MissingDataScanComponent;
  let fixture: ComponentFixture<MissingDataScanComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissingDataScanComponent, ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(MissingDataScanComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize theForm with numberOfDays control', () => {
    expect(component.theForm).toBeDefined();
    expect(component.theForm.get('numberOfDays')).toBeTruthy();
  });

  describe('state persistence', () => {
    it('should report isDirty as false before any edit', () => {
      expect(component.isDirty).toBeFalse();
    });

    it('should report isDirty as true once the form is edited', () => {
      component.theForm.get('numberOfDays').setValue(5);

      expect(component.isDirty).toBeTrue();
    });

    it('should snapshot the current form value via getDataToStore', () => {
      component.theForm.get('numberOfDays').setValue(7);

      expect(component.getDataToStore()).toEqual({ numberOfDays: 7 });
    });

    it('should default numberOfDays to null in getDataToStore when unset', () => {
      expect(component.getDataToStore()).toEqual({ numberOfDays: null });
    });

    it('should restore the form value via assignDataFromStorage', () => {
      component.assignDataFromStorage({ numberOfDays: 42 });

      expect(component.theForm.get('numberOfDays').value).toBe(42);
    });

    it('should do nothing when assignDataFromStorage is called with no state', () => {
      component.theForm.get('numberOfDays').setValue(9);

      component.assignDataFromStorage(null);

      expect(component.theForm.get('numberOfDays').value).toBe(9);
    });
  });
});
