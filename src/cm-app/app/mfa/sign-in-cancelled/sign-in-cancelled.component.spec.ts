import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';

import { SignInCancelledComponent } from './sign-in-cancelled.component';

describe('SignInCancelledComponent', () => {
  let component: SignInCancelledComponent;
  let fixture: ComponentFixture<SignInCancelledComponent>;

  const mockModalRef = {
    hide: jasmine.createSpy('hide'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SignInCancelledComponent],
      providers: [{ provide: BsModalRef, useValue: mockModalRef }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(SignInCancelledComponent);
    component = fixture.componentInstance;

    mockModalRef.hide.calls.reset();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have formClosed set to null initially', () => {
    expect(component.formClosed).toBeNull();
  });

  describe('returnToSignIn', () => {
    it('should set formClosed and hide the modal', () => {
      component.returnToSignIn();
      expect(component.formClosed).toBeTrue();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });
});
