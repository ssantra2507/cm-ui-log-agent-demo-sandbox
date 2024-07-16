import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, UntypedFormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { DictionaryService } from 'src/cm-services/public-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { AuthService, CoreService, FocusService, HelpService, RDEService } from 'projects/cm-midas-api';
import { FormsTabComponent } from './forms-tab.component';
import { Injectable, SimpleChange } from '@angular/core';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Keepalive } from '@ng-idle/keepalive';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ToastrModule } from 'ngx-toastr';
import { of } from 'rxjs';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { RdeService } from 'src/cm-services/core/rde.service';

@Injectable()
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

describe('FormsTabComponent', () => {
  let component: FormsTabComponent;
  let fixture: ComponentFixture<FormsTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ReactiveFormsModule,
        RouterTestingModule,
        HttpClientTestingModule,
        ToastrModule.forRoot(),
      ],
      declarations: [FormsTabComponent],
      providers: [
        AuthService,
        BsModalRef,
        BsModalService,
        DictionaryService,
        CMValidators,
        CoreService,
        HelpService,
        FormDefinitionService,
        FocusService,
        RDEService,
        Idle,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ FunctionCode: 'FD' }),
            },
          },
        },
        { provide: IdleExpiry, useClass: MockExpiry },
        Keepalive,
        UntypedFormBuilder
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FormsTabComponent);
    component = fixture.componentInstance;
    let customValidators = fixture.debugElement.injector?.get(CMValidators);
    component.theForm = new FormGroup({
      PromptColumnWidth: new FormControl(120, [
        customValidators.noInvalidCacheCharacters(),
        customValidators.positiveNumeric(1, 999),
        Validators.required,
        Validators.min(1), // Only positive numbers allowed
        Validators.max(999), // Max length of 3 digits
      ]),
      AllowLoadFromLastEntry: new FormControl(false),
      FocusRestriction: new FormGroup({
        Code: new FormControl(''),
        Name: new FormControl(''),
        OID: new FormControl(''),
      }),
    });
    component.PromptColumnWidth = 10;
    component.focusRestriction = {
      'Name': 'Some Description',
      'Code': '123',
      'OID': 12
    };
    component.AllowLoadFromLastEntry = false;
    fixture.detectChanges();
  });
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should update value if dictionary is selected in restriction modal', fakeAsync(() => {
    const injectedContent = {
      DisplayValue: 'Something',
      Code: '123',
      OID: 12
    }

    const selectedContent = {
      Name: 'Something',
      Code: '123',
      OID: 12
    }
    const dictService = fixture.debugElement.injector.get(DictionaryService);
    const dictSpy = spyOn(dictService, 'getSelectedValue').and.returnValue(of(injectedContent));

    component.ngOnInit();
    expect(dictSpy).toHaveBeenCalled();
    tick();

    expect(component.focusRestriction).toEqual(selectedContent);
    expect(component.theForm.get('FocusRestriction').value).toEqual(selectedContent);
  }));
  it('should update value of focus restriction data',() =>{
    const data = {
      DisplayValue: 'Something',
      Code: '123',
      OID: 12
    }
    component.theForm.get('FocusRestriction').patchValue(data);
    component.updateSelectedData(data);
 
    expect(component.focusRestriction.Name).toEqual('Something');
    expect(component.focusRestriction.Code).toEqual('123');
    expect(component.focusRestriction.OID).toEqual(12);
    expect(component.selectedFocusRestirctionValue).toEqual('Something');
    expect(component.theForm.get('FocusRestriction').value).toEqual(component.focusRestriction);
    expect(component.theForm.dirty).toBeTrue();
  });
  it('should update value if dictionary is selected in restriction modal is null',() =>{
    component.updateSelectedData(null);
 
    expect(component.focusRestriction.Name).toBeNull();
    expect(component.focusRestriction.Code).toBeNull();;
    expect(component.focusRestriction.OID).toBeNull();
    expect(component.selectedFocusRestirctionValue).toBeNull();
    expect(component.theForm.dirty).toBeTrue();
  });

  it('should call onClickFocusRestriction for web', () => {
    component.onClickFocusRestriction();
    expect(component.onClickFocusRestriction).toBeDefined();
  });

  it('should call onClickFocusRestriction for ipad expanded header', () => {
    component['formDefinitionService'].enableEditInfo = true;
    component.isIOSDevice = true;
    component.onClickFocusRestriction();
    expect(component.onClickFocusRestriction).toBeDefined();
  });

  it('should call onClickFocusRestriction for ipad collapsed header medium', () => {
    component['formDefinitionService'].enableEditInfo = false;
    component.focusRestrictionDropdown = true;
    component.isIOSDevice = true;
    component.onClickFocusRestriction();
    expect(component.onClickFocusRestriction).toBeDefined();
  });

  it('should call onClickFocusRestriction for ipad collapsed header small', () => {
    component['formDefinitionService'].enableEditInfo = false;
    component.focusRestrictionDropdown = false;
    component.isIOSDevice = true;
    component.onClickFocusRestriction();
    expect(component.onClickFocusRestriction).toBeDefined();
  });
});
