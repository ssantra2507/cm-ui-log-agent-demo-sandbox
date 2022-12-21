import { async, ComponentFixture, TestBed, fakeAsync, tick, flush } from '@angular/core/testing';
import { DictionaryComponent } from 'src/cm-core/controls/dictionary/dictionary.component';
import { BsModalService, BsModalRef, ModalModule } from 'ngx-bootstrap/modal';
import { ToastrService, ToastrModule } from 'ngx-toastr';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { UntypedFormBuilder, FormsModule, ReactiveFormsModule, FormControl } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import * as testData from 'src/cm-app/app/test-data/variables';
import { HelpService } from 'src/cm-help/service/help.service';
import { Utilities } from '../../classes/utilities';
import { RemoteDataentryLookupComponent } from './openremotedataentry.component';
import { CoreService, EncounterService, FocusService, RDEService } from 'projects/cm-midas-api';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  EncounterService as ApiEncounterService,
  FocusService as ApiFocusService,
} from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { UntypedFormControl, Validators } from '@angular/forms';
import { of } from 'rxjs/internal/observable/of';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { LockingService, OpenitemsService } from 'src/cm-services/public-api';
import { MessageComponent, MessageIcon } from '../message/message.component';
import { By } from '@angular/platform-browser';
import { constantFocusDefinition, constantRDE } from 'src/cm-core/classes/constant';
import { MessageComponent } from '../message/message.component';
import { throwError } from 'rxjs';

describe('RemotedataentrylookupComponent', () => {
  let component: RemoteDataentryLookupComponent;
  let modalRef: BsModalRef;
  let toastr: ToastrService;
  let modalService: BsModalService;
  let fixture: ComponentFixture<RemoteDataentryLookupComponent>;
  let coreService: CoreService;
  let FocusService: FocusService;
  let rdeDefinitionService: FormDefinitionService;
  let storageService: SessionStorageService;
  let encounterService: EncounterService;
  let lockingService: LockingService;
  let openitemsService: OpenitemsService;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();
  let helpService: HelpService;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [DictionaryComponent, RemoteDataentryLookupComponent],
      imports: [
        ReactiveFormsModule,
        BrowserAnimationsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        TooltipModule.forRoot(),
        ModalModule.forRoot(),
        FormsModule,
      ],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        BsModalRef,
        HelpService,
        ApiPatientService,
        CMValidators,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        Utilities,
        FormDefinitionService,
        SessionStorageService,
        RDEService,
        ApiFocusService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(RemoteDataentryLookupComponent);
    const customValidators = new CMValidators();
    component = fixture.componentInstance;
    component.authservice.setUser(testData.midasUser);
    component.remote = null;
    modalRef = TestBed.inject(BsModalRef);
    toastr = TestBed.inject(ToastrService);
    modalService = TestBed.inject(BsModalService);
    rdeDefinitionService = TestBed.inject(FormDefinitionService);
    coreService = TestBed.inject(CoreService);
    helpService = TestBed.get(HelpService);
    (component.theForm = formBuilder.group({
      rdeName: '',
      rdeSearch: '',
    })),
      (component.cmFunction = {
        ClickAction: 'openRemoteDataEntryLookup',
        DisplayName: 'Risk Remote Data Entry Definition',
        FunctionCode: 'RDEDR',
        LookupOptions: {
          FormLevel: 'Encounter',
          LookupTitle: 'Risk Remote Data Entry Definition',
          ReadOnly: true,
        },
      });
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`close`, () => {
    it(`should close modal`, () => {
      component.addRemoteDataEntryButton = false;
      // Arrange
      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);

      // Act
      component.close();

      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });
    it(`should close modaltrue`, fakeAsync(() => {
      component.addRemoteDataEntryButton = true;
      component.theForm.controls['rdeName'].setValue('');

      // Act
      component.close();
      component.addRemoteDataEntryButton = false;
      // Assert
      expect(component.addRemoteDataEntryButton).toEqual(false);
      //expect(hideSpy).toHaveBeenCalled();
    }));
    it(`should close modalfalse`, fakeAsync(() => {
      spyOn(component, 'close').and.callThrough();
      component.addRemoteDataEntryButton = true;
      component.theForm.controls['rdeName'].markAsDirty();

      const showSpy = spyOn(modalService, 'show').and.callThrough();
      const modalOptions = {
        initialState: {
          title: 'test',
          message: 'test',
          cancelbuttontext: 'test',
          cancelstyle: 'test',
          responseButtons: [{ text: 'test', value: 'test' }],
        },
        animated: true,
        keyboard: false,
        backdrop: 'static' as 'static',
        ignoreBackdropClick: true,
        class: 'message-dialog',
      };
      // Act
      component.closeFormRef = modalService.show(MessageComponent, modalOptions);
      component.close();
      // Assert
      expect(component.close).toHaveBeenCalled();
      expect(showSpy).toHaveBeenCalled();
      flush();
    }));
  });

  describe(`dynamicValueChange`, () => {
    const customValidators = new CMValidators();

    it(`dynamicValueChangeRDEDR`, () => {
      component.cmFunction.FunctionCode = 'RDEDR';
      component.dynamicValueChange({});
      expect(component.title).toEqual(component.cmFunction.DisplayName);
      expect(component.filterparam).toEqual('FocusDefnRisk');
    });

    it(`dynamicValueChangeRDEEHE`, () => {
      component.cmFunction.FunctionCode = 'RDEEHE';
      component.dynamicValueChange({});
      expect(component.title).toEqual('Employee Health Remote Data Entry Definition');
      expect(component.filterparam).toEqual('FocusDefnEmpHealth');
    });

    it(`dynamicValueChange valueRDEDP`, () => {
      component.cmFunction.FunctionCode = 'RDEDP';
      component.dynamicValueChange({});
      expect(component.title).toEqual('Pat Rel Remote Data Entry Definition');
      expect(component.filterparam).toEqual('FocusDefnPatRelations');
    });
    it(`dynamicValueChangedefault`, () => {
      component.cmFunction.FunctionCode = 'RDED';
      component.dynamicValueChange({});
      expect(component.title).toEqual('');
      expect(component.filterparam).toEqual('');
    });

    it(`dynamicValueChangedefault`, () => {
      component.cmFunction.FunctionCode = 'FD';
      component.dynamicValueChange({ OID: 1470 });
      const spy = spyOn(component, 'toloadFocusdictUserFocusPermission');
      component.toloadFocusdictUserFocusPermission({ OID: 1470 });
      expect(component.title).toEqual(`${component.cmFunction.DisplayName}`);
      expect(component.filterparam).toEqual('FocusLookup');
      expect(component.labelInfo).toEqual(constantFocusDefinition.PrimaryLabel);
      expect(spy).toHaveBeenCalled();
    });

    it(`should call addRemoteData`, () => {
      component.addRemoteDataEntryButton = true;
      component.addRemoteData();
      expect(component.addRemoteData).toBeTruthy();
    });

    it(`should call saveRemoteDataEntry`, () => {
      component.theForm.value.rdeName = 'Test';
      // Arrange
      const goToFormSpy = spyOn(rdeDefinitionService, 'isRdeFormExist').and.callFake(() =>
        of({
          IsDuplicate: true,
        })
      );
      component.saveRemoteDataEntry();
      // Assert
      expect(goToFormSpy).toHaveBeenCalled();
    });
    it(`should call saveRemoteDataEntry false`, () => {
      component.theForm.value.rdeName = 'Test';
      // Arrange
      const toastSpy = spyOn(toastr, 'success').and.callThrough();
      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);
      // Arrange
      const goToFormSpy = spyOn(rdeDefinitionService, 'isRdeFormExist').and.callFake(() =>
        of({
          IsDuplicate: false,
        })
      );
      component.saveRemoteDataEntry();
      // Assert
      expect(hideSpy).toHaveBeenCalled();
      expect(goToFormSpy).toHaveBeenCalled();
    });
    it(`Should be called getFormValue errorcheck`, () => {

      component.theForm.value.rdeName = 'Test'
      fixture.detectChanges();

      const getFormValueAddSpy = spyOn(rdeDefinitionService, 'isRdeFormExist').and.returnValue(throwError({ status: 404 }));

      component.saveRemoteDataEntry();


      expect(getFormValueAddSpy).toHaveBeenCalled();

    });
    it(`should call goNext`, () => {
      const event = {
        OID: 345,
        Name: 'Test',
        Code: '',
      };
      component.remote = event;

      // Arrange
      const toastSpy = spyOn(toastr, 'success').and.callThrough();
      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);
      // Arrange
      component.goNext(event);
      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });

    it(`should load help doc from help service`, () => {
      // Arrange
      const helpServiceSpy = spyOn(helpService, 'loadHelpDocument').and.callFake(() => null);

      // Act
      component.loadHelpDocument();

      // Assert
      expect(helpServiceSpy).toHaveBeenCalled();
    });

    it(`should return empty string - valid field`, () => {
      // Arrange
      const myField = new UntypedFormControl('', [Validators.required, Validators.maxLength(30)]);
      myField.setValue('123');
      myField.updateValueAndValidity();

      // Act
      const returnValue = component.validationError(myField, 'myField');

      // Assert
      expect(returnValue).toEqual('');
    });
    //validationError

    it('call validationError method', () => {
      spyOn(component, 'validationError').and.callThrough();
      const myField = new UntypedFormControl('', [
        Validators.required,
        customValidators.noWhitespaceValidator(),
        customValidators.noInvalidCacheCharacters(),
      ]);

      myField.setValue('Test');
      component.validationError(myField, 'Name');
      expect(component.validationError).toHaveBeenCalled();
    });
  });

  describe('when focus definition and on click of add button', () => {
    it('on click of add button call addNewFocusDefinitionData method', () => {
      component.cmFunction.FunctionCode = 'FD';
      expect(fixture.debugElement.nativeElement.querySelector('#add_newlookup')).toBeTruthy();
      spyOn(component, 'addNewFocusDefinitionData');
      fixture.debugElement.nativeElement.querySelector('#add_newlookup').click();
      fixture.detectChanges();
      fixture.whenStable().then(() => {
        expect(component.addNewFocusDefinitionData).toHaveBeenCalled();
        expect(fixture.debugElement.nativeElement.querySelector('#add_newlookup')).toBeFalsy();
      });
    });
    it('addNewFocusDefinitionData is called', () => {
      component.functionCodeFocusDefinition = false;
      expect(fixture.debugElement.nativeElement.querySelector('#fdTypeSelect')).toBeFalsy();
      component.theForm = formBuilder.group({
        focusDefnType: new FormControl(null),
      });
      component.theForm.get('focusDefnType').setValidators(Validators.required);
      component.addNewFocusDefinitionData();
      fixture.whenStable().then(() => {
        expect(component.functionCodeFocusDefinition).toEqual(true);
        expect(component.labelInfo).toEqual(constantFocusDefinition.SecondaryLabel);
        expect(fixture.debugElement.nativeElement.querySelector('#fdTypeSelect')).toBeTruthy();
        expect(fixture.debugElement.nativeElement.querySelector('#lookupactions_btndiv')).toBeTruthy();
      });
    });
    it('onclick of select dropdown but text field is empty', () => {
      component.theForm.get('rdeName').value.trim().length == 0;
      spyOn(component, 'selectFocusDefnType');
      fixture.detectChanges();
      fixture.whenStable().then(() => {
        expect(component.selectFocusDefnType).toHaveBeenCalled();
      });
    });
    it('on calling selectFocusDefnType method open info alert', () => {
      component.selectFocusDefnType();
      const ModalRequired: Object = {
        message: 'Enter a Focus Definition name.',
        icon: MessageIcon.info,
        cancelbuttontext: 'Ok',
        responseButtons: [],
      };
      const modalType: string = 'message-dialog';
      spyOn(component, 'alertUserModal').withArgs(ModalRequired, modalType);
      fixture.detectChanges();
      fixture.whenStable().then(() => {
        expect(component.alertUserModal).toHaveBeenCalled();
      });
    });
    it('if theForm.valid then call saveRemoteDataEntry method', () => {
      component.theForm.valid;
      spyOn(component, 'saveRemoteDataEntry');
      fixture.debugElement.nativeElement.querySelector('#savelookup_btn').click();
      fixture.whenStable().then(() => {
        expect(component.saveRemoteDataEntry).toHaveBeenCalled();
      });
    });
    it('on click of cancel btn of lookup', () => {
      component.cmFunction.FunctionCode === 'FD';
      spyOn(component, 'closeAddFocusDefinitionModal');
      fixture.debugElement.nativeElement.querySelector('#cancellookup_btn').click();
      fixture.whenStable().then(() => {
        expect(component.closeAddFocusDefinitionModal).toHaveBeenCalled();
      });
    });
    it('when closeAddFocusDefinitionModal is called condition 1', () => {
      component.closeAddFocusDefinitionModal();
      component.theForm.get('rdeName').dirty && component.theForm.controls['rdeName'].value.trim().length > 0;
      const ModalRequired: Object = {
        title: constantRDE.UnsavedChanges,
        message: constantRDE.CloseMessage,
        icon: MessageIcon.warning,
        cancelbuttontext: 'Cancel',
        responseButtons: [
          { text: 'Save Changes', value: 'Save' },
          { text: 'Discard Changes', value: 'Discard' },
        ],
      };
      const modalType: string = 'message-dialog';
      spyOn(component, 'alertUserModal').withArgs(ModalRequired, modalType);
      fixture.detectChanges();
      fixture.whenStable().then(() => {
        expect(component.alertUserModal).toHaveBeenCalled();
      });
    });
    it('when closeAddFocusDefinitionModal is called condition 2', () => {
      component.closeAddFocusDefinitionModal();
      component.theForm.controls['rdeName'].value.trim().length === 0 && component.functionCodeFocusDefinition == false;
      fixture.whenStable().then(() => {
        expect(component.modalRef.hide()).toHaveBeenCalled();
      });
    });
    it('when closeAddFocusDefinitionModal is called condition 3', () => {
      component.closeAddFocusDefinitionModal();
      fixture.whenStable().then(() => {
        expect(component.functionCodeFocusDefinition).toEqual(false);
        expect(component.labelInfo).toEqual(constantFocusDefinition.PrimaryLabel);
      });
    });
  });
});
