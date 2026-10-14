import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';

import { NewVerificationCodeComponent } from './new-verification-code.component';

describe('NewVerificationCodeComponent', () => {
  let component: NewVerificationCodeComponent;
  let fixture: ComponentFixture<NewVerificationCodeComponent>;

  const mockModalRef = {
    hide: jasmine.createSpy('hide'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewVerificationCodeComponent, ReactiveFormsModule],
      providers: [{ provide: BsModalRef, useValue: mockModalRef }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(NewVerificationCodeComponent);
    component = fixture.componentInstance;

    mockModalRef.hide.calls.reset();
  });

  afterEach(() => {
    component.ngOnDestroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('countdown', () => {
    it('should initialize secondsRemaining to expirySeconds on init', fakeAsync(() => {
      component.expirySeconds = 120;
      component.ngOnInit();
      expect(component.secondsRemaining).toBe(120);
      expect(component.formattedTimeRemaining).toBe('2:00');
    }));

    it('should count down by one second on each tick', fakeAsync(() => {
      component.expirySeconds = 5;
      component.ngOnInit();
      tick(1000);
      expect(component.secondsRemaining).toBe(4);
      tick(1000);
      expect(component.secondsRemaining).toBe(3);
    }));
  });

  describe('onTryDifferentMethod', () => {
    it('should emit tryDifferentMethod', fakeAsync(() => {
      component.ngOnInit();
      spyOn(component.tryDifferentMethod, 'emit');
      component.onTryDifferentMethod();
      expect(component.tryDifferentMethod.emit).toHaveBeenCalled();
    }));
  });

  describe('submitCode', () => {
    it('should not save when the code is empty', fakeAsync(() => {
      component.ngOnInit();
      component.submitCode();
      expect(component.formSaved).toBeNull();
      expect(mockModalRef.hide).not.toHaveBeenCalled();
    }));

    it('should save and hide the modal when the code is present', fakeAsync(() => {
      component.ngOnInit();
      component.codeForm.get('code').setValue('123456');
      component.submitCode();
      expect(component.formSaved).toBeTrue();
      expect(component.formClosed).toBeTrue();
      expect(mockModalRef.hide).toHaveBeenCalled();
    }));
  });

  describe('close', () => {
    it('should set formClosed and hide the modal without saving', fakeAsync(() => {
      component.ngOnInit();
      component.close();
      expect(component.formClosed).toBeTrue();
      expect(component.formSaved).toBeNull();
      expect(mockModalRef.hide).toHaveBeenCalled();
    }));
  });
});
