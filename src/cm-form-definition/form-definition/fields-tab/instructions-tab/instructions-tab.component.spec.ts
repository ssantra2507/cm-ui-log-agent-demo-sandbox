import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ChangeDetectorRef } from '@angular/core';

import { InstructionsTabComponent } from './instructions-tab.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { AuthService, CoreService, FocusService, RDEService } from 'projects/cm-midas-api';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';
import { FormControl, FormGroup } from '@angular/forms';
import { BehaviorSubject } from 'rxjs';
describe('InstructionsTabComponent', () => {
  let component: InstructionsTabComponent;
  let fixture: ComponentFixture<InstructionsTabComponent>;
  let fieldTabService: FieldTabService;
  let commonPropertiesService: CommonPropertiesService;
  class MockExpiry extends IdleExpiry {
    public lastDate: Date;
    public mockNow: Date;

    last(value?: Date): Date {
      if (value !== null) {
        this.lastDate = value;
      }

      return this.lastDate;
    }

    now(): Date {
      return this.mockNow || new Date();
    }
  }
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [InstructionsTabComponent],
      imports: [HttpClientTestingModule, NgIdleKeepaliveModule.forRoot(), ToastrModule.forRoot(), RouterTestingModule],
      providers: [
        BsModalService,
        ChangeDetectorRef,
        CMValidators,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        { provide: FieldTabService, useValue: { customizeFormValidate: () => null, validateAddrow: () => {}, validateTabOnChange: () => {} } },
        RDEService,
        CommonPropertiesService,
        CoreService,
        FocusService,
        AuthService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(InstructionsTabComponent);
    component = fixture.componentInstance;
    fieldTabService = TestBed.inject(FieldTabService);
    commonPropertiesService = TestBed.inject(CommonPropertiesService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnInit`, () => {
    it(`should Initialize Page Tracking`, () => {
      component.ngOnInit();
    });
    it('should update charCounter correctly', () => {
      const eventValue = '10';
      component.updateCharCount(eventValue);
      expect(component.charCounter).toBe(eventValue);
    });
    it('should call checkSpelling', () => {
      spyOn(Utilities, 'refreshKeyotiControls');
      //component.spellCheckerInit = true;
      component.checkSpelling();
      expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
    });
  });

  describe('onChange', () => {
    let mockFormGroup: FormGroup;
    let mockCheckForm: FormGroup;

    beforeEach(() => {
      mockFormGroup = new FormGroup({
        CriteriaInstructions: new FormControl(''),
        OtherControl: new FormControl(''),
      });

      mockCheckForm = new FormGroup({
        CriteriaInstructions: new FormControl(''),
        OtherControl: new FormControl(''),
      });

      component.definitionGridData = mockFormGroup;
    });

    it('should call customizeFormValidate with definitionGridData', () => {
      spyOn(fieldTabService, 'customizeFormValidate').and.returnValue(mockCheckForm);
      commonPropertiesService.inlineError = new BehaviorSubject<boolean>(false);

      component.onChange();

      expect(fieldTabService.customizeFormValidate).toHaveBeenCalledWith(mockFormGroup);
    });

    it('should remove CriteriaInstructions control from checkform', () => {
      spyOn(fieldTabService, 'customizeFormValidate').and.returnValue(mockCheckForm);
      commonPropertiesService.inlineError = new BehaviorSubject<boolean>(false);
      spyOn(mockCheckForm, 'removeControl').and.callThrough();

      component.onChange();

      expect(mockCheckForm.removeControl).toHaveBeenCalledWith('CriteriaInstructions');
    });

    it('should subscribe to inlineError and call validateAddrow', () => {
      const mockData = { field: 'test', error: 'error message' };
      commonPropertiesService.inlineError = new BehaviorSubject<any>(mockData);
      spyOn(fieldTabService, 'customizeFormValidate').and.returnValue(mockCheckForm);
      spyOn(fieldTabService, 'validateAddrow');

      component.onChange();

      expect(fieldTabService.validateAddrow).toHaveBeenCalledWith(mockCheckForm, jasmine.anything());
    });

    it('should handle when commonProperties.inlineError is null', () => {
      spyOn(fieldTabService, 'customizeFormValidate').and.returnValue(mockCheckForm);
      commonPropertiesService.inlineError = null;

      expect(() => component.onChange()).not.toThrow();
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe from all subscriptions', () => {
      const subSink = component['subSink'];
      spyOn(subSink, 'unsubscribe');

      component.ngOnDestroy();

      expect(subSink.unsubscribe).toHaveBeenCalled();
    });
  });
});
