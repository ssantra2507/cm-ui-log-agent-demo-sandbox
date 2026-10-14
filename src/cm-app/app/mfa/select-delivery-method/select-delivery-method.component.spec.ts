import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';

import { SelectDeliveryMethodComponent } from './select-delivery-method.component';

describe('SelectDeliveryMethodComponent', () => {
  let component: SelectDeliveryMethodComponent;
  let fixture: ComponentFixture<SelectDeliveryMethodComponent>;

  const mockModalRef = {
    hide: jasmine.createSpy('hide'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectDeliveryMethodComponent],
      providers: [{ provide: BsModalRef, useValue: mockModalRef }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectDeliveryMethodComponent);
    component = fixture.componentInstance;

    mockModalRef.hide.calls.reset();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have no delivery method selected', () => {
      expect(component.selectedMethod).toBeNull();
    });

    it('should default codeValidityMinutes to 3', () => {
      expect(component.codeValidityMinutes).toBe(3);
    });
  });

  describe('onDeliveryMethodChange', () => {
    it('should set selectedMethod', () => {
      component.onDeliveryMethodChange('email');
      expect(component.selectedMethod).toBe('email');
    });
  });

  describe('onEditMfaMethods', () => {
    it('should emit editMfaMethods', () => {
      spyOn(component.editMfaMethods, 'emit');
      component.onEditMfaMethods();
      expect(component.editMfaMethods.emit).toHaveBeenCalled();
    });
  });

  describe('sendCode', () => {
    it('should set formSaved, formClosed, and hide the modal', () => {
      component.sendCode();
      expect(component.formSaved).toBeTrue();
      expect(component.formClosed).toBeTrue();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });

  describe('close', () => {
    it('should set formClosed and hide the modal without saving', () => {
      component.close();
      expect(component.formClosed).toBeTrue();
      expect(component.formSaved).toBeNull();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });
});
