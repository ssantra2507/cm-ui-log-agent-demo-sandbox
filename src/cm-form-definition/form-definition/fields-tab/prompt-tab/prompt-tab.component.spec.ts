import { ChangeDetectorRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';

import { of } from 'rxjs';
import { PromptTabComponent } from './prompt-tab.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';

import { AuthService, CoreService, FocusService, NeonatalService, QMService, RDEService } from 'projects/cm-midas-api';
import { ToastrModule } from 'ngx-toastr';

class MockExpiry extends IdleExpiry {
  public lastDate: Date;
  public mockNow: Date;

  last(value?: Date): Date {
    if (value !== void 0) {
      this.lastDate = value;
    }
    return this.lastDate;
  }

  now(): Date {
    return this.mockNow || new Date();
  }
}

describe('PromptTabComponent', () => {
  let component: PromptTabComponent;
  let fixture: ComponentFixture<PromptTabComponent>;
  let modalService: BsModalService;
  let customValidators: CMValidators;

  let formDefinitionService: FormDefinitionService;
  let fieldTabService: FieldTabService;

  const alignmentResponse = {
    Results: {
      Dict: [
        { OID: '1', DisplayValue: 'CENTER', Code: 'C', Description: 'CENTER' },
        { OID: '2', DisplayValue: 'LEFT', Code: 'L', Description: 'LEFT' },
        { OID: '3', DisplayValue: 'RIGHT', Code: 'R', Description: 'RIGHT' },
      ],
    },
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [PromptTabComponent],
      imports: [HttpClientTestingModule, NgIdleKeepaliveModule.forRoot(), ToastrModule.forRoot()],
      providers: [
        BsModalService,
        ChangeDetectorRef,
        CMValidators,
        FormDefinitionService,
        FieldTabService,
        RDEService,
        CoreService,
        FocusService,
        AuthService,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        // LockingService (via FormDefinitionService -> AuthenticationService) injects QMService + NeonatalService.
        QMService,
        NeonatalService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(PromptTabComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    customValidators = TestBed.inject(CMValidators);
    formDefinitionService = TestBed.inject(FormDefinitionService);
    fieldTabService = TestBed.inject(FieldTabService);

    // Prevent real HTTP call during ngAfterViewInit -> getDropDownList
    spyOn(formDefinitionService, 'getDropdownlist').and.returnValue(of(alignmentResponse));

    fixture.detectChanges();
  });

  afterEach(() => {
    if (component) {
      component.ngOnDestroy();
    }
    if (fixture) {
      fixture.destroy();
    }
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call ngOnInit', () => {
    const spyPromptDisabled = spyOn(component, 'promptDisabled');
    component.ngOnInit();
    expect(spyPromptDisabled).toHaveBeenCalled();
  });

  it('should call getDropDownList and populate position', () => {
    // getDropdownlist was already called during fixture.detectChanges via ngAfterViewInit
    expect(formDefinitionService.getDropdownlist).toHaveBeenCalled();
    expect(component.position.length).toBe(4); // 1 empty + 3 from response
  });

  it('should call checkSpelling', () => {
    spyOn(Utilities, 'refreshKeyotiControls');
    component.checkSpelling();
    expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
  });

  it('should call promptAlignmentChange', () => {
    let fieldsTab = new FormArray([
      new FormGroup({
        PromptAlignment: new FormGroup({
          Name: new FormControl(''),
          OID: new FormControl(''),
          Code: new FormControl(''),
        }),
      }),
    ]);
    component.promptAlignmentChange(fieldsTab);
    expect(component.promptAlignmentChange).toBeTruthy();
  });

  it('should update charCounter correctly', () => {
    const eventValue = '10';
    component.updateCharCount(eventValue);
    expect(component.charCounter).toBe(eventValue);
  });

  it('should update validationError', () => {
    const selectedField = new FormGroup({
      PromptID: new FormControl('test'),
    });
    component.validationError(selectedField);
    const errorMessage = Utilities.validationError(selectedField, '');
    expect(errorMessage).toBe('');
  });

  it('should update call dissable', () => {
    component.definitionGridData = new FormGroup({
      PromptAlignment: new FormGroup({
        Name: new FormControl('LEFT'),
      }),
      DataEntryPrompt: new FormControl('prompt'),
      PromptID: new FormControl('123'),
      Criteria: new FormControl('test'),
      ResponseValidation: new FormGroup({
        Name: new FormControl('TEXT'),
      }),
    });
    component.promptDisabled(true);

    expect(component.definitionGridData.get('PromptAlignment')?.get('Name')?.value).toBe('');
    expect(component.definitionGridData.get('DataEntryPrompt')?.value).toBe('');
    expect(component.definitionGridData.get('PromptID')?.value).toBe('');
  });

  it('should update enable', () => {
    component.definitionGridData = new FormGroup({
      PromptAlignment: new FormGroup({
        Name: new FormControl({ value: '', disabled: true }),
      }),
      DataEntryPrompt: new FormControl({ value: '', disabled: true }),
      PromptID: new FormControl({ value: '', disabled: true }),
    });
    component.promptDisabled(false);

    expect(component.definitionGridData.get('PromptAlignment')?.get('Name')?.enabled).toBeTrue();
    expect(component.definitionGridData.get('DataEntryPrompt')?.enabled).toBeTrue();
    expect(component.definitionGridData.get('PromptID')?.enabled).toBeTrue();
  });

  it('should flag the tab invalid when disabling the prompt leaves the form INVALID', () => {
    component.definitionGridData = new FormGroup({
      PromptAlignment: new FormGroup({ Name: new FormControl('LEFT') }),
      DataEntryPrompt: new FormControl('prompt'),
      PromptID: new FormControl('123'),
    });
    spyOn(fieldTabService, 'customizeFormValidate').and.returnValue({ status: 'INVALID' } as unknown as FormGroup);
    spyOn(fieldTabService.tabvalid, 'next');

    component.promptDisabled(true);

    expect(fieldTabService.tabvalid.next).toHaveBeenCalledWith(true);
  });

  it('should drop DataEntryPrompt from the validation copy and revalidate on inline-error changes', () => {
    const checkform = new FormGroup({ DataEntryPrompt: new FormControl('x'), PromptID: new FormControl('1') });
    spyOn(fieldTabService, 'customizeFormValidate').and.returnValue(checkform as unknown as FormGroup);
    const validateAddrow = spyOn(fieldTabService, 'validateAddrow');

    component.onChange();

    expect(checkform.contains('DataEntryPrompt')).toBeFalse();
    // inlineError is a BehaviorSubject(false), so the subscription fires immediately.
    expect(validateAddrow).toHaveBeenCalledWith(checkform, false);
  });

  it('should update checkFieldsToShow', () => {
    component.definitionGridData = new FormGroup({
      ResponseValidation: new FormGroup({
        Name: new FormControl('GRID'),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
    });
    component.checkFieldsToShow();

    expect(component.checkFieldsToShow).toBeTruthy();
  });
});
