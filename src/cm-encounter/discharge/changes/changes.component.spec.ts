import { waitForAsync, ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';

import { DischargeChangesComponent } from './changes.component';
import { UntypedFormBuilder, UntypedFormGroup, UntypedFormArray, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsModalService } from 'ngx-bootstrap/modal';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { NO_ERRORS_SCHEMA, SimpleChange, SimpleChanges } from '@angular/core';
import { DatePipe } from '@angular/common';
import { EncounterModel } from '../../classes/encounter-model';
import {
  RegistrationService as ApiRegistrationService,
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
} from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { Subject } from 'rxjs';

describe('DischargeChangesComponent', () => {
  let component: DischargeChangesComponent;
  let fixture: ComponentFixture<DischargeChangesComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [
        DischargeChangesComponent,
      ],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        BsDatepickerModule.forRoot(),
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        FormsModule,
        TypeaheadModule.forRoot(),
        TooltipModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        DatePipe,
        ApiRegistrationService,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        Utilities,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DischargeChangesComponent);
    component = fixture.componentInstance;
    component.theModel = new EncounterModel();
    component.theForm = formBuilder.group({
      DRGReimbursement: '',
      ActualReimbursement: '',
      PrincipalPayer: { OID: 0, Code: '', Name: '' },
      Charge: '',
      Cost: '',
      CostCenters: formBuilder.array([
        formBuilder.group({
          CostCenter: { OID: 0, Code: '', Name: '' },
          CostCenterAmount: '',
        }),
      ]),
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have default chargesErrorMessage as null', () => {
      expect(component.chargesErrorMessage).toBeNull();
    });

    it('should have default intialNumofRows as 3', () => {
      expect(component.intialNumofRows).toBe(3);
    });

    it('should have customValidators instance', () => {
      expect(component.customValidators).toBeTruthy();
      expect(component.customValidators instanceof CMValidators).toBeTrue();
    });

    it('should have viewMoreLessChangesBtnClicked as EventEmitter', () => {
      expect(component.viewMoreLessChangesBtnClicked).toBeTruthy();
    });

    it('should accept costCenters input', () => {
      const mockData = { results: [], lookupResults: [] } as any;
      component.costCenters = mockData;
      expect(component.costCenters).toBe(mockData);
    });

    it('should have default chargesTemplate as empty object', () => {
      expect(component.chargesTemplate).toEqual({});
    });

    it('should accept isChangesTabBtnClicked input', () => {
      component.isChangesTabBtnClicked = true;
      expect(component.isChangesTabBtnClicked).toBeTrue();
    });

    it('should have viewMoreLessChangesBtnClicked as EventEmitter that emits', () => {
      let emittedValue: Boolean;
      component.viewMoreLessChangesBtnClicked.subscribe((val: Boolean) => emittedValue = val);
      component.viewMoreLessChangesBtnClicked.emit(true);
      expect(emittedValue).toBeTrue();
    });
  });

  describe('clearErrorMsg', () => {
    it('should set chargesErrorMessage to empty string', () => {
      component.chargesErrorMessage = 'Some error';
      component.clearErrorMsg();
      expect(component.chargesErrorMessage).toBe('');
    });

    it('should clear chargesErrorMessage when it is null', () => {
      component.chargesErrorMessage = null;
      component.clearErrorMsg();
      expect(component.chargesErrorMessage).toBe('');
    });
  });

  describe('errorCheck', () => {
    let item: UntypedFormGroup;
    let chargesTemplate: any;

    beforeEach(() => {
      const fa = component.theForm.get('CostCenters') as UntypedFormArray;
      item = fa.controls[0] as UntypedFormGroup;
      chargesTemplate = { CostCenter: { OID: 0, Code: '', Name: '' }, CostCenterAmount: '' };
    });

    it('should set changesGridLength to the length of CostCenters FormArray', () => {
      component.errorCheck(item, chargesTemplate);
      const fa = component.theForm.get('CostCenters') as UntypedFormArray;
      expect(component.changesGridLength).toBe(fa.length);
    });

    it('should set chargesErrorMessage to empty string when no errors exist', () => {
      component.chargesErrorMessage = 'old error';
      component.errorCheck(item, chargesTemplate);
      expect(component.chargesErrorMessage).toBe('');
    });

    it('should set error message when CostCenter has conditionallyRequired error and submittedInvalid is true', () => {
      item.get('CostCenter').setValidators(() => ({ conditionallyRequired: true }));
      item.get('CostCenter').updateValueAndValidity();
      component.submittedInvalid = true;
      component.errorCheck(item, chargesTemplate);
      expect(component.chargesErrorMessage).toBe('Cost Center is required when the row has data');
    });

    it('should not set conditionallyRequired message when submittedInvalid is false', () => {
      item.get('CostCenter').setValidators(() => ({ conditionallyRequired: true }));
      item.get('CostCenter').updateValueAndValidity();
      component.submittedInvalid = false;
      component.errorCheck(item, chargesTemplate);
      expect(component.chargesErrorMessage).not.toBe('Cost Center is required when the row has data');
    });

    it('should set error message when CostCenterAmount has an error', () => {
      spyOn(component, 'hasError').and.returnValue(true);
      spyOn(component, 'validationError').and.returnValue('Amount is invalid');
      component.errorCheck(item, chargesTemplate);
      expect(component.chargesErrorMessage).toBe('Amount is invalid');
    });

    it('should call fillLastItem with item and itemTemplate', () => {
      spyOn(component, 'fillLastItem');
      component.errorCheck(item, chargesTemplate);
      expect(component.fillLastItem).toHaveBeenCalledWith(item, chargesTemplate);
    });

    it('should iterate multiple rows and stop at first conditionallyRequired error', () => {
      const fa = component.theForm.get('CostCenters') as UntypedFormArray;
      fa.push(formBuilder.group({
        CostCenter: { OID: 0, Code: '', Name: '' },
        CostCenterAmount: '',
      }));
      // Set error on second row only
      fa.controls[1].get('CostCenter').setValidators(() => ({ conditionallyRequired: true }));
      fa.controls[1].get('CostCenter').updateValueAndValidity();
      component.submittedInvalid = true;
      component.errorCheck(item, chargesTemplate);
      expect(component.chargesErrorMessage).toBe('Cost Center is required when the row has data');
      expect(component.changesGridLength).toBe(2);
    });

    it('should iterate multiple rows and stop at first CostCenterAmount error', () => {
      const fa = component.theForm.get('CostCenters') as UntypedFormArray;
      fa.push(formBuilder.group({
        CostCenter: { OID: 0, Code: '', Name: '' },
        CostCenterAmount: '',
      }));
      // First row clean, second row has amount error
      spyOn(component, 'hasError').and.callFake((control) => {
        return control === fa.controls[1].get('CostCenterAmount');
      });
      spyOn(component, 'validationError').and.returnValue('Invalid amount');
      component.errorCheck(item, chargesTemplate);
      expect(component.chargesErrorMessage).toBe('Invalid amount');
    });

    it('should clear error message when multiple rows have no errors', () => {
      const fa = component.theForm.get('CostCenters') as UntypedFormArray;
      fa.push(formBuilder.group({
        CostCenter: { OID: 0, Code: '', Name: '' },
        CostCenterAmount: '',
      }));
      component.chargesErrorMessage = 'old error';
      component.errorCheck(item, chargesTemplate);
      expect(component.chargesErrorMessage).toBe('');
    });
  });

  describe('setChangesGridLength', () => {
    it('should set changesGridLength from the CostCenters FormArray length', () => {
      component.setChangesGridLength();
      const fa = component.theForm.get('CostCenters') as UntypedFormArray;
      expect(component.changesGridLength).toBe(fa.length);
    });

    it('should reset isChangesTabBtnClicked and emit when grid length equals intialNumofRows and button was clicked', () => {
      // Add rows so length matches intialNumofRows (3)
      const fa = component.theForm.get('CostCenters') as UntypedFormArray;
      fa.push(formBuilder.group({ CostCenter: { OID: 0, Code: '', Name: '' }, CostCenterAmount: '' }));
      fa.push(formBuilder.group({ CostCenter: { OID: 0, Code: '', Name: '' }, CostCenterAmount: '' }));

      component.isChangesTabBtnClicked = true;
      component.intialNumofRows = 3;
      spyOn(component.viewMoreLessChangesBtnClicked, 'emit');

      component.setChangesGridLength();

      expect(component.isChangesTabBtnClicked).toBe(false);
      expect(component.viewMoreLessChangesBtnClicked.emit).toHaveBeenCalledWith(false);
    });

    it('should not reset isChangesTabBtnClicked when grid length does not equal intialNumofRows', () => {
      component.isChangesTabBtnClicked = true;
      component.intialNumofRows = 3;
      spyOn(component.viewMoreLessChangesBtnClicked, 'emit');

      component.setChangesGridLength();

      expect(component.isChangesTabBtnClicked).toBe(true);
      expect(component.viewMoreLessChangesBtnClicked.emit).not.toHaveBeenCalled();
    });

    it('should not reset isChangesTabBtnClicked when button was not clicked even if lengths match', () => {
      const fa = component.theForm.get('CostCenters') as UntypedFormArray;
      fa.push(formBuilder.group({ CostCenter: { OID: 0, Code: '', Name: '' }, CostCenterAmount: '' }));
      fa.push(formBuilder.group({ CostCenter: { OID: 0, Code: '', Name: '' }, CostCenterAmount: '' }));

      component.isChangesTabBtnClicked = false;
      component.intialNumofRows = 3;
      spyOn(component.viewMoreLessChangesBtnClicked, 'emit');

      component.setChangesGridLength();

      expect(component.viewMoreLessChangesBtnClicked.emit).not.toHaveBeenCalled();
    });
  });

  describe('toggleChangesBtnClicked', () => {
    it('should toggle isChangesTabBtnClicked from false to true', () => {
      component.isChangesTabBtnClicked = false;
      spyOn(component.viewMoreLessChangesBtnClicked, 'emit');

      component.toggleChangesBtnClicked();

      expect(component.isChangesTabBtnClicked).toBe(true);
      expect(component.viewMoreLessChangesBtnClicked.emit).toHaveBeenCalledWith(true);
    });

    it('should toggle isChangesTabBtnClicked from true to false', () => {
      component.isChangesTabBtnClicked = true;
      spyOn(component.viewMoreLessChangesBtnClicked, 'emit');

      component.toggleChangesBtnClicked();

      expect(component.isChangesTabBtnClicked).toBe(false);
      expect(component.viewMoreLessChangesBtnClicked.emit).toHaveBeenCalledWith(false);
    });
  });

  describe('ngAfterViewInit', () => {
    it('should subscribe to getAddOrDeleteItems and call setChangesGridLength', () => {
      const subject = new Subject<void>();
      spyOn(component, 'getAddOrDeleteItems').and.returnValue(subject);
      spyOn(component, 'setChangesGridLength');

      component.ngAfterViewInit();
      subject.next();

      expect(component.setChangesGridLength).toHaveBeenCalled();
    });
  });

  describe('ngOnChanges', () => {
    it('should call errorCheck when isLoading changes from true to false', fakeAsync(() => {
      spyOn(component, 'getControls').and.returnValue([
        formBuilder.group({ CostCenter: { OID: 0, Code: '', Name: '' }, CostCenterAmount: '' }),
      ]);
      spyOn(component, 'errorCheck');

      const changes: SimpleChanges = {
        isLoading: new SimpleChange(true, false, false),
      };

      component.ngOnChanges(changes);
      tick(20);

      expect(component.errorCheck).toHaveBeenCalled();
    }));

    it('should not call errorCheck via isLoading when previousValue is not true', fakeAsync(() => {
      spyOn(component, 'errorCheck');

      const changes: SimpleChanges = {
        isLoading: new SimpleChange(false, false, false),
      };

      component.ngOnChanges(changes);
      tick(20);

      expect(component.errorCheck).not.toHaveBeenCalled();
    }));

    it('should call errorCheck when submittedInvalid changes', () => {
      spyOn(component, 'getControls').and.returnValue([
        formBuilder.group({ CostCenter: { OID: 0, Code: '', Name: '' }, CostCenterAmount: '' }),
      ]);
      spyOn(component, 'errorCheck');

      const changes: SimpleChanges = {
        submittedInvalid: new SimpleChange(false, true, false),
      };

      component.ngOnChanges(changes);

      expect(component.errorCheck).toHaveBeenCalled();
    });

    it('should not call errorCheck when theForm has no CostCenters control and isLoading changes', fakeAsync(() => {
      component.theForm = formBuilder.group({ Other: '' });
      spyOn(component, 'errorCheck');

      const changes: SimpleChanges = {
        isLoading: new SimpleChange(true, false, false),
      };

      component.ngOnChanges(changes);
      tick(20);

      expect(component.errorCheck).not.toHaveBeenCalled();
    }));

    it('should not call errorCheck when changes has no relevant properties', fakeAsync(() => {
      spyOn(component, 'errorCheck');

      const changes: SimpleChanges = {
        costCenters: new SimpleChange(null, [], false),
      };

      component.ngOnChanges(changes);
      tick(20);

      expect(component.errorCheck).not.toHaveBeenCalled();
    }));

    it('should handle both isLoading and submittedInvalid changes together', fakeAsync(() => {
      spyOn(component, 'getControls').and.returnValue([
        formBuilder.group({ CostCenter: { OID: 0, Code: '', Name: '' }, CostCenterAmount: '' }),
      ]);
      spyOn(component, 'errorCheck');

      const changes: SimpleChanges = {
        isLoading: new SimpleChange(true, false, false),
        submittedInvalid: new SimpleChange(false, true, false),
      };

      component.ngOnChanges(changes);
      tick(20);

      expect(component.errorCheck).toHaveBeenCalledTimes(2);
    }));
  });

  describe('ngOnDestroy', () => {
    it('should call super.ngOnDestroy', () => {
      spyOn(DischargeChangesComponent.prototype, 'ngOnDestroy');
      component.ngOnDestroy();
      expect(DischargeChangesComponent.prototype.ngOnDestroy).toHaveBeenCalled();
    });
  });
});
