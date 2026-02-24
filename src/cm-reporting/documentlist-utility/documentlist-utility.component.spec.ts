import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DocumentlistUtilityComponent } from './documentlist-utility.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DocumentService } from 'src/cm-services/core/document.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { of, Subject } from 'rxjs';
import { CoreService } from 'src/cm-services/core/core.service';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { HelpService, MidasFunctions } from 'projects/cm-midas-api';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';

const mockAuthService = {
  getUser: jasmine.createSpy('getUser').and.returnValue({ SessionID: '123', name: 'Test User' }),
};
const mockUIControlService = { setTemplateParams: jasmine.createSpy('setTemplateParams') };
const mockCoreService = jasmine.createSpyObj('CoreService', ['init', 'getSiteParameter']);
mockCoreService.getSiteParameter.and.returnValue(of({}));
const mockDocumentService = { uiAllCMDocsLUSet: () => of([]), uIReporTrackLetterModuleLUBuild: () => of([]), uIDocumentGroupLUSet: () => of([]) };
const mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
const mockPatientService = { clearPatient: jasmine.createSpy('clearPatient'), patientLookupDetails: of({ Name: 'Test Patient' }) };
const mockCommonPropertiesService = { siteParameters$: of({}) };
const mockToastrService = { success: jasmine.createSpy('success'), error: jasmine.createSpy('error') };
const mockHelpService = { loadHelpDocument: jasmine.createSpy('loadHelpDocument') };

describe('DocumentlistUtilityComponent', () => {
  let component: DocumentlistUtilityComponent;
  let fixture: ComponentFixture<DocumentlistUtilityComponent>;
  let routerEvents$: Subject<any>;
  let fb: FormBuilder;

  beforeEach(async () => {
    routerEvents$ = new Subject();
    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
      declarations: [DocumentlistUtilityComponent],
      providers: [
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: UIControlComponentService, useValue: mockUIControlService },
        { provide: CoreService, useValue: mockCoreService },
        {
          provide: Router,
          useValue: {
            events: routerEvents$.asObservable(),
            navigate: jasmine.createSpy(),
          },
        },
        { provide: DocumentService, useValue: mockDocumentService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'TEST_FUNC' } } } },
        { provide: ToastrService, useValue: mockToastrService },
        { provide: HelpService, useValue: mockHelpService },
        { provide: CMValidators, useValue: {} },
        FormBuilder,
      ],
      teardown: { destroyAfterEach: false },
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DocumentlistUtilityComponent);
    component = fixture.componentInstance;
    fb = TestBed.inject(FormBuilder);
    fixture.detectChanges();
    spyOn(component, 'initializePageTracking');

    // setup docOptions for radio tests
    component.docOptions = [
      { key: 'doc', text: 'Document' },
      { key: 'group', text: 'Document Group' },
      { key: 'func', text: 'Function' },
    ];
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize the form with expected controls', () => {
    expect(component.theForm.contains('patientName')).toBeTrue();
    expect(component.theForm.contains('generatedFrom')).toBeTrue();
    expect(component.theForm.contains('generatedTo')).toBeTrue();
    expect(component.theForm.contains('documentList')).toBeTrue();
  });

  it('should return correct text for docUtilSelected', () => {
    expect(component.docUtilSelected('doc')).toBe('Document');
    expect(component.docUtilSelected('group')).toBe('Document Group');
    expect(component.docUtilSelected('func')).toBe('Function');
    expect(component.docUtilSelected('unknown')).toBeUndefined();
  });

  it('should set radioSelected, docOptionSelection, selectedDictionary, and lookupID', () => {
    spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ SessionID: '999' }));
    const event = { detail: 'group' } as any;

    component.getRadioValue(event);

    expect(component.radioSelected).toBe('group');
    expect(component.docOptionSelection).toBe('Document Group');
    expect(component.selectedDictionary).toBe('ReporTrackGroupsByProduct');
    expect(component.lookupID).toBe('999');
  });

  it('should default to first option if radio.detail is null', () => {
    spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ SessionID: '888' }));
    const event = { detail: null } as any;

    component.getRadioValue(event);

    expect(component.radioSelected).toBe('doc');
    expect(component.docOptionSelection).toBe('Document');
    expect(component.selectedDictionary).toBe('AllCareManagementDocuments');
    expect(component.lookupID).toBe('888');
  });

  it('should call helpService.loadHelpDocument', () => {
    component.loadHelpDocument();
    expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('Document_list');
  });

  it('should mark submittedInvalid true if form invalid', () => {
    component.theForm.get('patientName')?.setValue('');
    component.submitToSearch();

    expect(component.submittedInvalid).toBeTrue();
    expect(component.hasResults).toBeFalse();
  });

  it('should set hasResults true and call grid methods if form valid', () => {
    component.theForm.get('patientName')?.setValue('Jane');

    spyOn(component, 'getGridCount');
    spyOn(component, 'sendGridPayloadToDocumentList');

    component.submitToSearch();

    expect(component.submittedInvalid).toBeFalse();
    expect(component.hasResults).toBeTrue();
    expect(component.getGridCount).toHaveBeenCalled();
    expect(component.sendGridPayloadToDocumentList).toHaveBeenCalled();
  });
});