import { async, ComponentFixture, TestBed, fakeAsync, tick, flush } from '@angular/core/testing';
import { DictionaryComponent } from 'src/cm-core/controls/dictionary/dictionary.component';
import { BsModalService, BsModalRef, ModalModule } from 'ngx-bootstrap/modal';
import { ToastrService, ToastrModule } from 'ngx-toastr';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { FormBuilder, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import * as testData from 'src/cm-app/app/test-data/variables';
import { HelpService } from 'src/cm-help/service/help.service';
import { Utilities } from '../../classes/utilities';
import { RemoteDataentryLookupComponent } from './openremotedataentry.component';
import { CoreService } from 'projects/cm-midas-api';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  EncounterService as ApiEncounterService,
} from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormControl, Validators } from '@angular/forms';
import { of } from 'rxjs/internal/observable/of';
describe('RemotedataentrylookupComponent', () => {
  let component: RemoteDataentryLookupComponent;
  let modalRef: BsModalRef;
  let toastr: ToastrService;
  let modalService: BsModalService;
  let fixture: ComponentFixture<RemoteDataentryLookupComponent>;
  let coreService: CoreService;
  const formBuilder: FormBuilder = new FormBuilder();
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
        { provide: FormBuilder, useValue: formBuilder },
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
      const content = {
        content: {
          formclosed: true,
          value: 'save'
        },
        hide() { },
        setClass: {}
      }
      component.addRemoteDataEntryButton = true;
      // Arrange this.modalService.onHidden
      const service = spyOn(modalService, 'show').and.callFake(() => null);
      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);
      component.closeFormRef.content = content.content


      // Act
      component.close();

      // Assert
      expect(service).toHaveBeenCalled();
      expect(hideSpy).toHaveBeenCalled();

    }));
  });

  describe(`dynamicValueChange`, () => {
    const customValidators = new CMValidators();

    it(`dynamicValueChangeRDEDR`, () => {
      component.cmFunction.FunctionCode = 'RDEDR';
      component.dynamicValueChange();
      expect(component.title).toEqual(component.cmFunction.DisplayName);
      expect(component.filterparam).toEqual('FocusDefnRisk');
    });

    it(`dynamicValueChangeRDEEHE`, () => {
      component.cmFunction.FunctionCode = 'RDEEHE';
      component.dynamicValueChange();
      expect(component.title).toEqual('Employee Health Remote Data Entry Definition');
      expect(component.filterparam).toEqual('FocusDefnEmpHealth');
    });

    it(`dynamicValueChange valueRDEDP`, () => {
      component.cmFunction.FunctionCode = 'RDEDP';
      component.dynamicValueChange();
      expect(component.title).toEqual('Pat Rel Remote Data Entry Definition');
      expect(component.filterparam).toEqual('FocusDefnPatRelations');
    });
    it(`dynamicValueChangedefault`, () => {
      component.cmFunction.FunctionCode = 'RDED';
      component.dynamicValueChange();
      expect(component.title).toEqual('');
      expect(component.filterparam).toEqual('');
    });

    it(`should call addRemoteData`, () => {
      component.addRemoteDataEntryButton = true;
      component.addRemoteData();
      expect(component.addRemoteData).toBeTruthy();
    });

    it(`should call saveRemoteDataEntry`, () => {
      // Arrange
      const toastSpy = spyOn(toastr, 'success').and.callThrough();
      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);
      component.saveRemoteDataEntry();
      // Assert
      expect(toastSpy).toHaveBeenCalledWith(
        'Successfully saved.',
        '',
        {
          positionClass: 'toast-top-center',
        }
      );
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
      const myField = new FormControl('', [Validators.required, Validators.maxLength(30)]);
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
      const myField = new FormControl('', [
        Validators.required,
        customValidators.noWhitespaceValidator(),
        customValidators.noInvalidCacheCharacters(),
      ]);

      myField.setValue('Test');
      component.validationError(myField, 'Name');
      expect(component.validationError).toHaveBeenCalled();
    });
  });
});
