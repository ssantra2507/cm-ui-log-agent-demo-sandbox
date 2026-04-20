import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormBuilder, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { RGWorkComponent } from './work.component';

describe('RGWorkComponent', () => {
  let component: RGWorkComponent;
  let fixture: ComponentFixture<RGWorkComponent>;
  const fb = new UntypedFormBuilder();

  const mockModalService = {
    show: jasmine.createSpy('show'),
    onHide: jasmine.createSpy('onHide'),
    onHidden: jasmine.createSpy('onHidden'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
      declarations: [RGWorkComponent],
      providers: [
        { provide: BsModalService, useValue: mockModalService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(RGWorkComponent, { set: { template: '' } })
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(RGWorkComponent);
    component = fixture.componentInstance;
    component.theModel = {} as any;
    component.theForm = fb.group({
      WorkEmail: [''],
      WorkZIP: [''],
      WorkState: [{ OID: 1, Code: 'CA', Name: 'California' }],
    });
  });

  // ──────────────────────────────────────────────────
  // INITIAL STATE
  // ──────────────────────────────────────────────────
  describe('INITIAL STATE', () => {
    it('should create with correct defaults, inputs, and utility references', () => {
      expect(component).toBeTruthy();
      expect(component.invalidEmail).toBeFalse();
      expect(component.invalidZip).toBeFalse();
      expect(component.utils).toBeDefined();
      expect(component.theForm).toBeDefined();
      expect(component.theModel).toBeDefined();
    });
  });

  // ──────────────────────────────────────────────────
  // ngOnInit
  // ──────────────────────────────────────────────────
  describe('ngOnInit', () => {
    it('should call checkForValidEmail and checkForValidZip', () => {
      const emailSpy = spyOn(component, 'checkForValidEmail');
      const zipSpy = spyOn(component, 'checkForValidZip');

      component.ngOnInit();

      expect(emailSpy).toHaveBeenCalled();
      expect(zipSpy).toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────────────
  // checkForValidEmail
  // ──────────────────────────────────────────────────
  describe('checkForValidEmail', () => {
    it('should set invalidEmail to false when WorkEmail is valid', () => {
      component.theForm.get('WorkEmail').setValidators(Validators.email);
      component.theForm.get('WorkEmail').setValue('test@test.com');
      component.theForm.get('WorkEmail').updateValueAndValidity();

      component.checkForValidEmail();

      expect(component.invalidEmail).toBeFalse();
    });

    it('should set invalidEmail to true when WorkEmail is invalid (email or required)', () => {
      // email validation failure
      component.theForm.get('WorkEmail').setValidators(Validators.email);
      component.theForm.get('WorkEmail').setValue('not-an-email');
      component.theForm.get('WorkEmail').updateValueAndValidity();
      component.checkForValidEmail();
      expect(component.invalidEmail).toBeTrue();

      // required validation failure
      component.theForm.get('WorkEmail').setValidators(Validators.required);
      component.theForm.get('WorkEmail').setValue('');
      component.theForm.get('WorkEmail').updateValueAndValidity();
      component.checkForValidEmail();
      expect(component.invalidEmail).toBeTrue();
    });
  });

  // ──────────────────────────────────────────────────
  // checkForValidZip
  // ──────────────────────────────────────────────────
  describe('checkForValidZip', () => {
    it('should set invalidZip based on WorkZIP validity', () => {
      // valid zip
      component.theForm.get('WorkZIP').setValue('12345');
      component.checkForValidZip();
      expect(component.invalidZip).toBeFalse();

      // invalid zip (required but empty)
      component.theForm.get('WorkZIP').setValidators(Validators.required);
      component.theForm.get('WorkZIP').setValue('');
      component.theForm.get('WorkZIP').updateValueAndValidity();
      component.checkForValidZip();
      expect(component.invalidZip).toBeTrue();
    });
  });

  // ──────────────────────────────────────────────────
  // stateChanged
  // ──────────────────────────────────────────────────
  describe('stateChanged', () => {
    it('should return early without modifying value when Code equals Name', () => {
      component.theForm.get('WorkState').setValue({ OID: 1, Code: 'CA', Name: 'CA' });
      const setValueSpy = spyOn(component.theForm.get('WorkState'), 'setValue');

      component.stateChanged();

      expect(setValueSpy).not.toHaveBeenCalled();
    });

    it('should set WorkState Name to Code value when Code differs from Name', () => {
      component.theForm.get('WorkState').setValue({ OID: 1, Code: 'CA', Name: 'California' });

      component.stateChanged();

      const updatedState = component.theForm.get('WorkState').value;
      expect(updatedState).toEqual({ OID: 1, Code: 'CA', Name: 'CA' });
    });
  });
});
