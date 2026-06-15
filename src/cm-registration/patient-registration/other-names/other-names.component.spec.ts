import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, QueryList } from '@angular/core';
import { ReactiveFormsModule, FormsModule, UntypedFormBuilder } from '@angular/forms';
import { RGOtherNamesComponent } from './other-names.component';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { MidasFunctions } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('RGOtherNamesComponent', () => {
  let component: RGOtherNamesComponent;
  let fixture: ComponentFixture<RGOtherNamesComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  const uiControlComponentServiceMock = {
    addUIControlNameToList: jasmine.createSpy('addUIControlNameToList'),
    onUIControlValueChange: jasmine.createSpy('onUIControlValueChange'),
    clearUIControlList: jasmine.createSpy('clearUIControlList'),
    UIControlValueChanges: { subscribe: jasmine.createSpy('subscribe') },
    saveOrTabDeferGeneric: { subscribe: jasmine.createSpy('subscribe') },
    formPatchCompleted: jasmine.createSpy('formPatchCompleted'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [RGOtherNamesComponent],
      imports: [ReactiveFormsModule, FormsModule],
      providers: [
        { provide: UIControlComponentService, useValue: uiControlComponentServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(RGOtherNamesComponent);
    component = fixture.componentInstance;

    component.theForm = formBuilder.group({
      PreviousPatientName: [''],
    });
    component.theModel = {} as any;
    component.submittedInvalid = false;
    component.isInquiry = false;
    component.functionCode = null;

    uiControlComponentServiceMock.addUIControlNameToList.calls.reset();
    uiControlComponentServiceMock.onUIControlValueChange.calls.reset();
  });

  // ─── INITIAL STATE & INPUT BINDINGS ──────────────────────────────

  describe('INITIAL STATE', () => {
    it('should create with correct defaults and accept all inputs', () => {
      // Component created
      expect(component).toBeTruthy();

      // Default template
      expect(component.PreviousPatientNameTemplate).toEqual({
        PreviousPatientName: [''],
        DateNameEntered: '',
      });

      // onKeyPress from Utilities
      expect(component.onKeyPress).toBe(Utilities.onKeyPress);

      // Constructor injects service
      expect(component['uiControlComponentService']).toBeTruthy();

      // ngOnInit is safe to call
      expect(() => component.ngOnInit()).not.toThrow();

      // @Input bindings
      const form = formBuilder.group({ PreviousPatientName: ['test'] });
      component.theForm = form;
      expect(component.theForm).toBe(form);

      const model = { PreviousPatientName: [{ PreviousPatientName: ['John'], DateNameEntered: '2020-01-01' }] } as any;
      component.theModel = model;
      expect(component.theModel).toBe(model);

      component.submittedInvalid = true;
      expect(component.submittedInvalid).toBeTrue();

      component.functionCode = MidasFunctions.REGI;
      expect(component.functionCode).toBe(MidasFunctions.REGI);

      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });
  });

  // ─── PUBLIC METHODS ──────────────────────────────────────────────

  describe('onUIControlValueChanged', () => {
    it('should disable PreviousPatientName control and delegate to service', () => {
      const control = component.theForm.get('PreviousPatientName');
      control.enable();
      expect(control.enabled).toBeTrue();

      component.onUIControlValueChanged('PreviousPatientName', 'someEvent');

      expect(control.disabled).toBeTrue();
      expect(uiControlComponentServiceMock.onUIControlValueChange)
        .toHaveBeenCalledWith('PreviousPatientName', 'someEvent');
    });

    it('should handle different field names and null values', () => {
      component.onUIControlValueChanged('SomeOtherField', { data: 123 });
      expect(uiControlComponentServiceMock.onUIControlValueChange)
        .toHaveBeenCalledWith('SomeOtherField', { data: 123 });

      uiControlComponentServiceMock.onUIControlValueChange.calls.reset();

      component.onUIControlValueChanged('PreviousPatientName', null);
      expect(component.theForm.get('PreviousPatientName').disabled).toBeTrue();
      expect(uiControlComponentServiceMock.onUIControlValueChange)
        .toHaveBeenCalledWith('PreviousPatientName', null);
    });
  });

  // ─── INHERITED (UiFaControlComponent) ────────────────────────────

  describe('INHERITED - ngAfterViewInit', () => {
    it('should register ViewChild fgNames with the service and handle empty lists', () => {
      // Empty ViewChildren - should not throw
      component.dictMultrComponents = new QueryList();
      component.multitextComponents = new QueryList();
      expect(() => component.ngAfterViewInit()).not.toThrow();
      expect(uiControlComponentServiceMock.addUIControlNameToList).not.toHaveBeenCalled();

      // With a multitext component
      const mockMultitext = { fgName: 'PreviousPatientName' };
      component.multitextComponents.reset([mockMultitext as any]);
      component.ngAfterViewInit();
      expect(uiControlComponentServiceMock.addUIControlNameToList)
        .toHaveBeenCalledWith('PreviousPatientName');
    });
  });

  describe('INHERITED - onUIControlValueChange', () => {
    it('should delegate to uiControlComponentService', () => {
      component.onUIControlValueChange('testField', 'testValue');
      expect(uiControlComponentServiceMock.onUIControlValueChange)
        .toHaveBeenCalledWith('testField', 'testValue');
    });
  });
});
