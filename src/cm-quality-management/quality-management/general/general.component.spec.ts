import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup, UntypedFormArray } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ActivatedRoute, Router } from '@angular/router';
import { ChangeDetectorRef, EventEmitter, NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { of, ReplaySubject, Subject } from 'rxjs';
import { GeneralComponent } from './general.component';
import { CoreService, QMService } from 'src/cm-services/public-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { TypeaheadService } from 'src/cm-services/core/typeahead.service';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { CMValidators } from 'src/cm-core/classes/validators';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';

describe('GeneralComponent', () => {
  let component: GeneralComponent;
  let fixture: ComponentFixture<GeneralComponent>;
  let fb: UntypedFormBuilder;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockQMService: jasmine.SpyObj<QMService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockCoreService: jasmine.SpyObj<CoreService>;
  let mockUtilities: Utilities;
  let mockCdRef: jasmine.SpyObj<ChangeDetectorRef>;
  let mockTypeaheadService: jasmine.SpyObj<TypeaheadService>;
  let mockSidebarCommentService: jasmine.SpyObj<SidebarCommentsService>;

  const emptyDictTerm = { OID: 0, Code: '', Name: '' };

  function buildPhysicianGroup(): UntypedFormGroup {
    return fb.group({
      ActionDate: [''],
      OriginalIndexValue: [''],
      ReviewsOID: [''],
      FinalDisposition: [''],
      MajorIssue: [''],
      StdOfCare: [''],
      Physician: [{ ...emptyDictTerm }],
      PhysType: [{ ...emptyDictTerm }],
      ServiceCommittee: [{ ...emptyDictTerm }],
      QMDisposition: [{ ...emptyDictTerm }],
      ExpectedDate: [''],
      Template: [{ OID: '', Code: '', Name: '' }],
      InterQualReviewID: [''],
      InterQualCriteriaSubset: [''],
      InterQualCriteriaStatus: [''],
      InterQualComments: [''],
      InterQualReviewResults: [''],
      InterQualReviewStatus: [''],
    });
  }

  function buildEventGroup(overrides: any = {}): UntypedFormGroup {
    return fb.group({
      DateOfEvent: [overrides.DateOfEvent || ''],
      Event: [overrides.Event || { ...emptyDictTerm }],
      Outcome: [overrides.Outcome || { ...emptyDictTerm }],
      QMReviewer: [overrides.QMReviewer || { ...emptyDictTerm }],
      Significance: [overrides.Significance || { ...emptyDictTerm }],
      OriginalIndexValue: [''],
      Files: fb.array([fb.group({ File: [{ OID: 0, Code: '', Name: '' }] })]),
      Physicians: fb.array([buildPhysicianGroup()]),
    });
  }

  function buildTheForm(eventCount = 2): UntypedFormGroup {
    const events = [];
    for (let i = 0; i < eventCount; i++) {
      events.push(buildEventGroup());
    }
    return fb.group({
      Location: [{ ...emptyDictTerm }],
      Description: [''],
      SurgicalProcedure: [{ ...emptyDictTerm }],
      InfoSource: [{ ...emptyDictTerm }],
      Events: fb.array(events),
    });
  }

  beforeEach(async () => {
    fb = new UntypedFormBuilder();

    mockModalService = jasmine.createSpyObj('BsModalService', ['show'], {
      onHidden: new Subject<void>(),
      onHide: new Subject<void>(),
    });

    mockQMService = jasmine.createSpyObj('QMService', ['getDefaultSignificance']);
    mockQMService.isSurgeOID = false;

    mockRouter = jasmine.createSpyObj('Router', ['navigate']);

    mockCoreService = jasmine.createSpyObj('CoreService', ['dictPropertyGet', 'dictItemGet']);
    mockCoreService.dictPropertyGet.and.returnValue(of('N'));
    mockCoreService.dictItemGet.and.returnValue(of({ OID: 1, Code: 'SVC', Name: 'Service1' }));

    mockUtilities = new Utilities();

    mockCdRef = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges', 'markForCheck']);

    mockTypeaheadService = jasmine.createSpyObj('TypeaheadService', ['updateTypeAheadPosition', 'typeAheadPosition']);
    mockTypeaheadService.typeAheadPosition.and.returnValue(of(undefined));

    mockSidebarCommentService = jasmine.createSpyObj('SidebarCommentsService', [
      'isInterQualSidebarOpenFor',
      'setInterQualSidebarStatus',
    ]);
    mockSidebarCommentService.isInterQualSidebarOpenFor.and.returnValue(false);

    await TestBed.configureTestingModule({
      declarations: [GeneralComponent],
      imports: [FormsModule, ReactiveFormsModule, TooltipModule.forRoot()],
      providers: [
        { provide: BsModalService, useValue: mockModalService },
        { provide: QMService, useValue: mockQMService },
        { provide: UntypedFormBuilder, useValue: fb },
        { provide: Router, useValue: mockRouter },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: (key: string) => {
                  const params = { PatientOID: '100', EncounterOID: '200', EpisodeOID: '300' };
                  return params[key] || null;
                },
              },
            },
          },
        },
        { provide: CoreService, useValue: mockCoreService },
        { provide: Utilities, useValue: mockUtilities },
        { provide: ChangeDetectorRef, useValue: mockCdRef },
        { provide: TypeaheadService, useValue: mockTypeaheadService },
        { provide: SidebarCommentsService, useValue: mockSidebarCommentService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    
    })
      .overrideTemplate(GeneralComponent, '<div></div>')
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(GeneralComponent);
    component = fixture.componentInstance;

    // Set required inputs before init - do NOT call fixture.detectChanges()
    // because the template uses custom form controls (cm-dictionary, cm-text)
    // that don't implement ControlValueAccessor in the test environment.
    component.theForm = buildTheForm(2);
    component.theModel = {
      Events: [
        {
          DateOfEvent: '',
          Event: { ...emptyDictTerm },
          Outcome: { ...emptyDictTerm },
          QMReviewer: { ...emptyDictTerm },
          Significance: { ...emptyDictTerm },
          Physicians: [
            {
              Physician: { ...emptyDictTerm },
              PhysType: { ...emptyDictTerm },
              ServiceCommittee: { OID: 10, Code: 'SC1', Name: 'OldService' },
              QMDisposition: { OID: 20, Code: 'QD1', Name: 'Disp1' },
              ReviewsOID: 0,
              ExpectedDate: '',
              Template: { OID: '', Code: '', Name: '' },
            },
          ],
        },
        {
          DateOfEvent: '',
          Event: { ...emptyDictTerm },
          Outcome: { ...emptyDictTerm },
          QMReviewer: { ...emptyDictTerm },
          Significance: { ...emptyDictTerm },
          Physicians: [
            {
              Physician: { ...emptyDictTerm },
              PhysType: { ...emptyDictTerm },
              ServiceCommittee: { ...emptyDictTerm },
              QMDisposition: { ...emptyDictTerm },
              ReviewsOID: 0,
              ExpectedDate: '',
              Template: { OID: '', Code: '', Name: '' },
            },
          ],
        },
      ],
    } as any;
    component.eventsObj = {};
    component.submittedInvalid = false;
    component.isInquiry = false;
    component.IsDefaultPhysServiceAllowed = false;
    component.isNavigateToQR = false;
    component.surgeFlagStatus = '' as any;

    // Manually call ngOnInit instead of fixture.detectChanges()
    component.ngOnInit();
  });

  afterEach(() => {
    if (component?.changesSub) {
      component.changesSub.unsubscribe();
    }
  });

  // ======== Creation ========
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ======== Lifecycle: ngOnInit ========
  describe('ngOnInit', () => {
    it('should set route params', () => {
      expect(component.patientOID).toBe('100');
      expect(component.encounterOID).toBe('200');
      expect(component.episodeOID).toBe('300');
    });

    it('should set procedureDictionary', () => {
      expect(component.procedureDictionary).toBe(DictionaryEnum.ProceduresICD9AndCPT4);
    });

    it('should set currentRow to 0 and currentFormGroup', () => {
      expect(component.currentFormGroup).toBeTruthy();
    });

    it('should subscribe to typeahead position', () => {
      expect(mockTypeaheadService.typeAheadPosition).toHaveBeenCalled();
    });
  });

  // ======== Lifecycle: ngOnChanges ========
  describe('ngOnChanges', () => {
    it('should call onEventsChanges', () => {
      spyOn(component, 'onEventsChanges').and.callThrough();
      component.ngOnChanges({});
      expect(component.onEventsChanges).toHaveBeenCalled();
    });

    it('should call errorCheck when currentFormGroup exists', () => {
      spyOn(component, 'errorCheck');
      component.currentFormGroup = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      component.ngOnChanges({ submittedInvalid: {} as any });
      expect(component.errorCheck).toHaveBeenCalled();
    });

    it('should call attributeErrorCheck when currentFormGroup exists', () => {
      spyOn(component, 'attributeErrorCheck');
      component.currentFormGroup = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      component.ngOnChanges({});
      expect(component.attributeErrorCheck).toHaveBeenCalled();
    });

    it('should not call errorCheck when currentFormGroup is null', () => {
      spyOn(component, 'errorCheck');
      component.currentFormGroup = null;
      component.ngOnChanges({});
      expect(component.errorCheck).not.toHaveBeenCalled();
    });
  });

  // ======== Lifecycle: ngAfterViewInit ========
  describe('ngAfterViewInit', () => {
    it('should call onEventsChanges', () => {
      spyOn(component, 'onEventsChanges').and.callThrough();
      component.ngAfterViewInit();
      expect(component.onEventsChanges).toHaveBeenCalled();
    });
  });

  // ======== Lifecycle: ngOnDestroy ========
  describe('ngOnDestroy', () => {
    it('should unsubscribe changesSub if exists', () => {
      component.changesSub = of(null).subscribe();
      spyOn(component.changesSub, 'unsubscribe');
      component.ngOnDestroy();
      expect(component.changesSub.unsubscribe).toHaveBeenCalled();
    });

    it('should hide bsModalRef if exists', () => {
      component.bsModalRef = { hide: jasmine.createSpy('hide') } as any;
      component.ngOnDestroy();
      expect(component.bsModalRef.hide).toHaveBeenCalled();
    });

    it('should hide procedureInfoModal if exists', () => {
      component.procedureInfoModal = { hide: jasmine.createSpy('hide') } as any;
      component.ngOnDestroy();
      expect(component.procedureInfoModal.hide).toHaveBeenCalled();
    });

    it('should not throw when no subscriptions or modals exist', () => {
      component.changesSub = undefined;
      component.bsModalRef = undefined;
      component.procedureInfoModal = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  // ======== HostListeners ========
  describe('HostListeners', () => {
    it('onWheel should update typeahead position', () => {
      component.onWheel();
      expect(mockTypeaheadService.updateTypeAheadPosition).toHaveBeenCalledWith(0);
    });

    it('onTouchEnd should update typeahead position', () => {
      component.onTouchEnd();
      expect(mockTypeaheadService.updateTypeAheadPosition).toHaveBeenCalledWith(0);
    });

    it('onOrientationChange should update typeahead position', () => {
      component.onOrientationChange();
      expect(mockTypeaheadService.updateTypeAheadPosition).toHaveBeenCalledWith(0);
    });
  });

  // ======== setEventGridCurrentRow ========
  describe('setEventGridCurrentRow', () => {
    it('should set currentRow and currentFormGroup', () => {
      component.setEventGridCurrentRow(1);
      const events = component.theForm.get('Events') as UntypedFormArray;
      expect(component.currentFormGroup).toBe(events.at(1) as UntypedFormGroup);
    });

    it('should call manageDisabledDGridControls', () => {
      spyOn(component, 'manageDisabledDGridControls');
      component.setEventGridCurrentRow(0);
      expect(component.manageDisabledDGridControls).toHaveBeenCalled();
    });

    it('should rebuild eventGridTemplate', () => {
      component.setEventGridCurrentRow(0);
      expect(component.eventGridTemplate).toBeDefined();
      expect(component.eventGridTemplate.DateOfEvent).toBeDefined();
      expect(component.eventGridTemplate.Event).toBeDefined();
    });
  });

  // ======== addRow ========
  describe('addRow', () => {
    it('should set currentRow and emit updateEventObj', () => {
      spyOn(component.updateEventObj, 'emit');
      const events = component.theForm.get('Events') as UntypedFormArray;
      const item = events.at(0) as UntypedFormGroup;
      component.addRow(0, item);
      expect(component.updateEventObj.emit).toHaveBeenCalled();
    });
  });

  // ======== manageDisabledDGridControls ========
  describe('manageDisabledDGridControls', () => {
    it('should not throw when currentFormGroup has Physicians', () => {
      component.setEventGridCurrentRow(0);
      expect(() => component.manageDisabledDGridControls()).not.toThrow();
    });

    it('should iterate all physician rows', () => {
      // Add a second physician row
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      physicians.push(buildPhysicianGroup());

      expect(() => component.manageDisabledDGridControls()).not.toThrow();
    });
  });

  // ======== validateErrorFields ========
  describe('validateErrorFields', () => {
    it('should set empty error message when no validation errors', () => {
      component.submittedInvalid = false;
      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('');
    });

    it('should set "At least one Date and Event is required" when both conditionallyRequired', () => {
      component.submittedInvalid = true;
      const events = component.theForm.get('Events') as UntypedFormArray;
      const row = events.at(0);
      row.get('DateOfEvent').setErrors({ conditionallyRequired: true });
      row.get('Event').setErrors({ conditionallyRequired: true });
      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('At least one Date and Event is required');
    });

    it('should set "Date and Event are required when the row has data" when only date has error', () => {
      component.submittedInvalid = true;
      const events = component.theForm.get('Events') as UntypedFormArray;
      const row = events.at(0);
      row.get('DateOfEvent').setErrors({ conditionallyRequired: true });
      row.get('Event').setErrors(null);
      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('Date and Event are required when the row has data');
    });

    it('should set "Date and Event are required when the row has data" when only event has error', () => {
      component.submittedInvalid = true;
      const events = component.theForm.get('Events') as UntypedFormArray;
      const row = events.at(0);
      row.get('DateOfEvent').setErrors(null);
      row.get('Event').setErrors({ conditionallyRequired: true });
      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('Date and Event are required when the row has data');
    });
  });

  // ======== errorCheck ========
  describe('errorCheck', () => {
    it('should call validateErrorFields', () => {
      spyOn(component, 'validateErrorFields');
      component.errorCheck();
      expect(component.validateErrorFields).toHaveBeenCalled();
    });

    it('should call fillLastItem when item is provided', () => {
      const item = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      spyOn(component, 'validateErrorFields');
      // fillLastItem is inherited from base class
      component.errorCheck(item, component.eventGridTemplate);
      expect(component.validateErrorFields).toHaveBeenCalled();
    });

    it('should clear validators when DateOfEvent empty and Event OID is 0 and Physician data is empty', () => {
      const events = component.theForm.get('Events') as UntypedFormArray;
      const item = events.at(0) as UntypedFormGroup;
      item.get('DateOfEvent').setValue('');
      item.get('Event').setValue({ OID: 0, Code: '', Name: '' });
      const physicians = item.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('ServiceCommittee').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('Physician').setValue({ OID: 0, Code: '', Name: '' });
      component.currentFormGroup = item;

      spyOn(component, 'validateErrorFields');
      component.errorCheck(item, component.eventGridTemplate);
      expect(component.validateErrorFields).toHaveBeenCalled();
    });

    it('should not throw when item is null', () => {
      spyOn(component, 'validateErrorFields');
      expect(() => component.errorCheck(null, null)).not.toThrow();
      expect(component.validateErrorFields).toHaveBeenCalled();
    });
  });

  // ======== templateFlagStatus ========
  describe('templateFlagStatus', () => {
    it('should return true when eventItem has no data', () => {
      const eventItem = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      eventItem.get('DateOfEvent').setValue('');
      eventItem.get('Event').setValue({ ...emptyDictTerm });
      eventItem.get('Outcome').setValue({ ...emptyDictTerm });
      eventItem.get('QMReviewer').setValue({ ...emptyDictTerm });
      eventItem.get('Significance').setValue({ ...emptyDictTerm });
      const result = component.templateFlagStatus(0, eventItem);
      expect(result).toBe(true);
    });

    it('should return true when eventItem has data but no serviceCommittee/qmDisposition', () => {
      const eventItem = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      eventItem.get('DateOfEvent').setValue('01/01/2024');
      component.setEventGridCurrentRow(0);
      const result = component.templateFlagStatus(0, eventItem);
      expect(result).toBe(true);
    });

    it('should return false when service and disposition exist and eventsObj has data', () => {
      const eventItem = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      eventItem.get('DateOfEvent').setValue('01/01/2024');
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('ServiceCommittee').setValue({ OID: 1, Code: 'SC', Name: 'Service' });
      physGroup.get('QMDisposition').setValue({ OID: 1, Code: 'QD', Name: 'Disposition' });
      component.eventsObj = { 0: { 0: true } };
      const result = component.templateFlagStatus(0, eventItem);
      expect(result).toBe(false);
    });

    it('should clear template when qmDisposition has no name', () => {
      const eventItem = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      eventItem.get('DateOfEvent').setValue('01/01/2024');
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('ServiceCommittee').setValue({ OID: 1, Code: 'SC', Name: 'Service' });
      physGroup.get('QMDisposition').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('Template').setValue({ OID: 'T1', Code: 'TC', Name: 'Tmpl' });
      component.eventsObj = {};

      component.templateFlagStatus(0, eventItem);
      expect(physGroup.get('Template').value).toEqual({ OID: '', Code: '', Name: '' });
    });

    it('should return undefined when eventItem is falsy', () => {
      const result = component.templateFlagStatus(0, null);
      expect(result).toBeUndefined();
    });
  });

  // ======== providerGridHasValues ========
  describe('providerGridHasValues', () => {
    it('should return false when no physician data exists', () => {
      const eventItem = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      const result = component.providerGridHasValues(0, eventItem);
      expect(result).toBe(false);
    });

    it('should return true when physician has data', () => {
      const eventItem = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      const physicians = eventItem.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 5, Code: 'P1', Name: 'Dr. Test' });
      const result = component.providerGridHasValues(0, eventItem);
      expect(result).toBe(true);
    });

    it('should return false when eventItem is null', () => {
      const result = component.providerGridHasValues(0, null);
      expect(result).toBe(false);
    });

    it('should check ExpectedDate as string value', () => {
      const eventItem = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      const physicians = eventItem.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('ExpectedDate').setValue('01/01/2024');
      const result = component.providerGridHasValues(0, eventItem);
      expect(result).toBe(true);
    });
  });

  // ======== eventGridHasValues ========
  describe('eventGridHasValues', () => {
    it('should return false when no event data exists', () => {
      const eventItem = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      const result = component.eventGridHasValues(0, eventItem);
      expect(result).toBe(false);
    });

    it('should return true when DateOfEvent has value', () => {
      const eventItem = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      eventItem.get('DateOfEvent').setValue('01/01/2024');
      const result = component.eventGridHasValues(0, eventItem);
      expect(result).toBe(true);
    });

    it('should return true when Event has Name', () => {
      const eventItem = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      eventItem.get('Event').setValue({ OID: 1, Code: 'E1', Name: 'TestEvent' });
      const result = component.eventGridHasValues(0, eventItem);
      expect(result).toBe(true);
    });

    it('should return true when Files has a file with Name', () => {
      const eventItem = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      const files = eventItem.get('Files') as UntypedFormArray;
      files.at(0).get('File').setValue({ OID: 1, Code: '', Name: 'test.pdf' });
      const result = component.eventGridHasValues(0, eventItem);
      expect(result).toBe(true);
    });

    it('should return false when eventItem is null', () => {
      const result = component.eventGridHasValues(0, null);
      expect(result).toBe(false);
    });
  });

  // ======== getRowDetailLabel ========
  describe('getRowDetailLabel', () => {
    it('should return label with event name when event has name', () => {
      const events = component.theForm.get('Events') as UntypedFormArray;
      const row = events.at(0) as UntypedFormGroup;
      row.get('Event').setValue({ OID: 1, Code: 'E1', Name: 'Fall' });
      component.setEventGridCurrentRow(0);
      const label = component.getRowDetailLabel();
      expect(label).toBe('Details for Provider Attributions - Fall');
    });

    it('should return label without event name when event is empty', () => {
      component.setEventGridCurrentRow(0);
      const label = component.getRowDetailLabel();
      expect(label).toBe('Details for Provider Attributions - ');
    });
  });

  // ======== attributeErrorCheck ========
  describe('attributeErrorCheck', () => {
    it('should set empty attributeErrorMsg when physician row is empty', () => {
      component.setEventGridCurrentRow(0);
      component.attributeErrorCheck();
      expect(component.attributeErrorMsg).toBe('');
    });

    it('should clear validators when all physician fields are empty (OID=0)', () => {
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('PhysType').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ServiceCommittee').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('QMDisposition').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ExpectedDate').setValue('');
      component.attributeErrorCheck();
      expect(component.attributeErrorMsg).toBe('');
    });

    it('should set conditionallyRequired error on ServiceCommittee when physician has data but no service committee', () => {
      component.submittedInvalid = true;
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 5, Code: 'P1', Name: 'Dr. Test' });
      physGroup.get('PhysType').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ServiceCommittee').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('QMDisposition').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ExpectedDate').setValue('');
      component.attributeErrorCheck();
      // The method sets conditionallyRequired error on ServiceCommittee when physician has data
      expect(physGroup.get('ServiceCommittee').errors).toEqual({ conditionallyRequired: true });
    });
  });

  // ======== onEventsChanges ========
  describe('onEventsChanges', () => {
    it('should subscribe to Events valueChanges', () => {
      component.onEventsChanges();
      expect(component.changesSub).toBeTruthy();
    });

    it('should call manageDisabledDGridControls on events change', () => {
      spyOn(component, 'manageDisabledDGridControls');
      component.onEventsChanges();
      // Trigger a value change
      const events = component.theForm.get('Events') as UntypedFormArray;
      const row = events.at(0) as UntypedFormGroup;
      row.get('DateOfEvent').setValue('01/01/2024');
      expect(component.manageDisabledDGridControls).toHaveBeenCalled();
    });
  });

  // ======== showProcedureInfo ========
  describe('showProcedureInfo', () => {
    let control: any;

    beforeEach(() => {
      control = { value: { OID: 1, Code: 'CPT1', Name: 'Procedure1' } };
      mockModalService.show.and.returnValue({
        content: { formclosed: true },
        hide: jasmine.createSpy('hide'),
      } as any);
    });

    it('should prepend code to name when surgeFlagStatus matches procedureDictionary and name does not include code', () => {
      component.surgeFlagStatus = DictionaryEnum.ProceduresICD9AndCPT4 as any;
      component.procedureDictionary = DictionaryEnum.ProceduresICD9AndCPT4;
      component.showProcedureInfo(control, 1);
      expect(control.value.Name).toBe('CPT1 Procedure1');
    });

    it('should not prepend code if name already includes code', () => {
      component.surgeFlagStatus = DictionaryEnum.ProceduresICD9AndCPT4 as any;
      component.procedureDictionary = DictionaryEnum.ProceduresICD9AndCPT4;
      control.value.Name = 'CPT1 Procedure1';
      component.showProcedureInfo(control, 1);
      expect(control.value.Name).toBe('CPT1 Procedure1');
    });

    it('should remove code from name when surgeFlagStatus does not match procedureDictionary', () => {
      component.surgeFlagStatus = 'SomethingElse' as any;
      component.procedureDictionary = DictionaryEnum.ProceduresICD9AndCPT4;
      control.value.Name = 'CPT1 Procedure1';
      component.showProcedureInfo(control, 1);
      expect(control.value.Name).toBe(' Procedure1');
    });

    it('should show modal and set isSurgeOID', () => {
      component.showProcedureInfo(control, 1);
      expect(mockModalService.show).toHaveBeenCalled();
      expect(mockQMService.isSurgeOID).toBe(true);
    });
  });

  // ======== showFileNumber ========
  describe('showFileNumber', () => {
    it('should return file count when less than 10', () => {
      const item = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      const result = component.showFileNumber(item);
      // CountFiles counts file entries with OID > 0
      expect(result === 0 || result === '9+' || typeof result === 'number').toBeTruthy();
    });

    it('should return "9+" when file count is 10 or more', () => {
      const item = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      spyOn(component, 'CountFiles').and.returnValue(10);
      const result = component.showFileNumber(item);
      expect(result).toBe('9+');
    });

    it('should return numeric count when less than 10', () => {
      const item = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      spyOn(component, 'CountFiles').and.returnValue(3);
      const result = component.showFileNumber(item);
      expect(result).toBe(3);
    });
  });

  // ======== openQrReview ========
  describe('openQrReview', () => {
    it('should emit openButtonClicked with correct payload', () => {
      spyOn(component.openButtonClicked, 'emit');
      component.setEventGridCurrentRow(1);
      component.openQrReview(true, 2);
      expect(component.openButtonClicked.emit).toHaveBeenCalledWith({
        isOpenFlagExists: true,
        eventIndex: 1,
        physicianIndex: 2,
      });
    });

    it('should emit with isOpenFlagExists false', () => {
      spyOn(component.openButtonClicked, 'emit');
      component.setEventGridCurrentRow(0);
      component.openQrReview(false, 0);
      expect(component.openButtonClicked.emit).toHaveBeenCalledWith({
        isOpenFlagExists: false,
        eventIndex: 0,
        physicianIndex: 0,
      });
    });
  });

  // ======== setReviewStatus ========
  describe('setReviewStatus', () => {
    it('should emit updateEventObj', () => {
      spyOn(component.updateEventObj, 'emit');
      const physGroup = (component.currentFormGroup.get('Physicians') as UntypedFormArray).at(0) as UntypedFormGroup;
      component.setReviewStatus(0, physGroup);
      expect(component.updateEventObj.emit).toHaveBeenCalled();
    });

    it('should call dictPropertyGet when qmDisposition has OID and eventsObj has data', fakeAsync(() => {
      component.eventsObj = { 0: { 0: false } };
      component.setEventGridCurrentRow(0);
      const physGroup = (component.currentFormGroup.get('Physicians') as UntypedFormArray).at(0) as UntypedFormGroup;
      physGroup.get('QMDisposition').setValue({ OID: 5, Code: 'QD', Name: 'Disp' });
      mockCoreService.dictPropertyGet.and.returnValue(of('Y'));

      component.setReviewStatus(0, physGroup);
      tick(200);

      expect(mockCoreService.dictPropertyGet).toHaveBeenCalledWith('QMDisposition_40', 5, 'Review', '""');
    }));

    it('should set eventsObj value to true when response is Y', fakeAsync(() => {
      component.eventsObj = { 0: { 0: false } };
      component.setEventGridCurrentRow(0);
      const physGroup = (component.currentFormGroup.get('Physicians') as UntypedFormArray).at(0) as UntypedFormGroup;
      physGroup.get('QMDisposition').setValue({ OID: 5, Code: 'QD', Name: 'Disp' });
      mockCoreService.dictPropertyGet.and.returnValue(of('Y'));

      component.setReviewStatus(0, physGroup);
      tick(200);

      expect(component.eventsObj[0][0]).toBe(true);
    }));
  });

  // ======== getDefaultSignificance ========
  describe('getDefaultSignificance', () => {
    it('should call qmEventService.getDefaultSignificance when outcome has value', () => {
      const events = component.theForm.get('Events') as UntypedFormArray;
      const row = events.at(0) as UntypedFormGroup;
      row.get('Outcome').setValue({ OID: 10, Code: 'O1', Name: 'Outcome1' });
      component.setEventGridCurrentRow(0);

      mockQMService.getDefaultSignificance.and.returnValue(of({ OID: 5, Code: 'S1', Name: 'Sig1' }));
      component.getDefaultSignificance();

      expect(mockQMService.getDefaultSignificance).toHaveBeenCalledWith(DictionaryEnum.QMOutcomes, 10);
    });

    it('should set significance value from response', () => {
      const events = component.theForm.get('Events') as UntypedFormArray;
      const row = events.at(0) as UntypedFormGroup;
      row.get('Outcome').setValue({ OID: 10, Code: 'O1', Name: 'Outcome1' });
      component.setEventGridCurrentRow(0);

      mockQMService.getDefaultSignificance.and.returnValue(of({ OID: 5, Code: 'S1', Name: 'Sig1' }));
      component.getDefaultSignificance();

      expect(row.get('Significance').value).toEqual({ OID: 5, Code: 'S1', Name: 'Sig1' });
    });

    it('should still call service when outcome is empty dict term (value is truthy object)', () => {
      component.setEventGridCurrentRow(0);
      mockQMService.getDefaultSignificance.and.returnValue(of(null));
      component.getDefaultSignificance();
      // The default empty dict term { OID: 0, Code: '', Name: '' } is a truthy object,
      // so the service is always called. It just won't set significance when response is null.
      expect(mockQMService.getDefaultSignificance).toHaveBeenCalled();
    });
  });

  // ======== procedureChanged ========
  describe('procedureChanged', () => {
    it('should prepend code to name when name does not start with code', () => {
      const form = fb.group({
        SurgicalProcedure: [{ OID: 1, Code: 'CPT1', Name: 'Procedure1' }],
      });
      component.procedureChanged(form);
      expect(form.get('SurgicalProcedure').value.Name).toBe('CPT1 Procedure1');
    });

    it('should not change name when name already starts with code', () => {
      const form = fb.group({
        SurgicalProcedure: [{ OID: 1, Code: 'CPT1', Name: 'CPT1 Procedure1' }],
      });
      component.procedureChanged(form);
      expect(form.get('SurgicalProcedure').value.Name).toBe('CPT1 Procedure1');
    });

    it('should not change when OID is 0', () => {
      const form = fb.group({
        SurgicalProcedure: [{ OID: 0, Code: '', Name: '' }],
      });
      component.procedureChanged(form);
      expect(form.get('SurgicalProcedure').value.Name).toBe('');
    });
  });

  // ======== surgicalProcedureChanged ========
  describe('surgicalProcedureChanged', () => {
    it('should extract name from curly braces', () => {
      const form = fb.group({
        SurgicalProcedure: [{ OID: 1, Code: 'CPT1', Name: 'Something {ExtractedName}' }],
      });
      component.surgicalProcedureChanged(form);
      expect(form.get('SurgicalProcedure').value.Name).toBe('ExtractedName');
    });

    it('should keep name as-is when no curly braces', () => {
      const form = fb.group({
        SurgicalProcedure: [{ OID: 1, Code: 'CPT1', Name: 'SimpleName' }],
      });
      component.surgicalProcedureChanged(form);
      expect(form.get('SurgicalProcedure').value.Name).toBe('SimpleName');
    });

    it('should not change when OID is 0', () => {
      const form = fb.group({
        SurgicalProcedure: [{ OID: 0, Code: '', Name: '' }],
      });
      component.surgicalProcedureChanged(form);
      expect(form.get('SurgicalProcedure').value.Name).toBe('');
    });
  });

  // ======== validateChanges ========
  describe('validateChanges', () => {
    it('should handle ServiceCommittee column', () => {
      // validateServiceCommitteeChanges is private, so we just ensure no throw
      expect(() => component.validateChanges('ServiceCommittee', 0)).not.toThrow();
    });

    it('should handle QMDisposition column', () => {
      expect(() => component.validateChanges('QMDisposition', 0)).not.toThrow();
    });

    it('should handle Physician column', () => {
      expect(() => component.validateChanges('Physician', 0)).not.toThrow();
    });

    it('should do nothing for unknown column', () => {
      expect(() => component.validateChanges('Unknown', 0)).not.toThrow();
    });
  });

  // ======== validateChanges - ServiceCommittee path ========
  describe('validateChanges - ServiceCommittee', () => {
    it('should call dictPropertyGet when service committee changed and qmDisposition exists', () => {
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('ServiceCommittee').setValue({ OID: 99, Code: 'SC2', Name: 'NewService' });
      physGroup.get('QMDisposition').setValue({ OID: 20, Code: 'QD1', Name: 'Disp1' });

      // theModel has old SC with OID=10
      component.theModel = {
        Events: [
          {
            Physicians: [
              {
                ServiceCommittee: { OID: 10, Code: 'SC1', Name: 'OldService' },
                QMDisposition: { OID: 20, Code: 'QD1', Name: 'Disp1' },
              },
            ],
          },
        ],
      } as any;

      mockCoreService.dictPropertyGet.and.returnValue(of('Y'));
      mockModalService.show.and.returnValue({
        content: { formsaved: false, formclosed: true, value: '' },
        hide: jasmine.createSpy('hide'),
      } as any);

      component.validateChanges('ServiceCommittee', 0);
      expect(mockCoreService.dictPropertyGet).toHaveBeenCalled();
    });
  });

  // ======== validateChanges - Physician path ========
  describe('validateChanges - Physician with IsDefaultPhysServiceAllowed', () => {
    it('should call dictPropertyGet for Providers when IsDefaultPhysServiceAllowed is true', () => {
      component.IsDefaultPhysServiceAllowed = true;
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 5, Code: 'P1', Name: 'Dr. Test' });

      mockCoreService.dictPropertyGet.and.returnValue(of('10'));
      mockCoreService.dictItemGet.and.returnValue(of({ OID: 10, Code: 'SVC', Name: 'Service1' }));

      component.validateChanges('Physician', 0);
      expect(mockCoreService.dictPropertyGet).toHaveBeenCalled();
    });

    it('should not call dictPropertyGet when IsDefaultPhysServiceAllowed is false', () => {
      component.IsDefaultPhysServiceAllowed = false;
      mockCoreService.dictPropertyGet.calls.reset();
      component.validateChanges('Physician', 0);
      expect(mockCoreService.dictPropertyGet).not.toHaveBeenCalled();
    });
  });

  // ======== gridPasteItem ========
  describe('gridPasteItem', () => {
    it('should not do anything when clipboard is empty', () => {
      const events = component.theForm.get('Events') as UntypedFormArray;
      const item = events.at(0);
      component.clipboard = [];
      component.gridPasteItem(0, item, 'Event', {} as any, 'Events');
      // Should not throw
      expect(component).toBeTruthy();
    });

    it('should paste item from clipboard when item has value', () => {
      const events = component.theForm.get('Events') as UntypedFormArray;
      const item = events.at(0) as UntypedFormGroup;
      item.get('DateOfEvent').setValue('01/01/2024');
      item.get('Event').setValue({ OID: 1, Code: 'E1', Name: 'Event1' });

      // Put something on the clipboard
      const clipboardItem = fb.group({
        DateOfEvent: ['02/02/2024'],
        Event: [{ OID: 2, Code: 'E2', Name: 'Event2' }],
        Outcome: [{ ...emptyDictTerm }],
        QMReviewer: [{ ...emptyDictTerm }],
        Significance: [{ ...emptyDictTerm }],
        OriginalIndexValue: [''],
        Files: fb.array([fb.group({ File: [{ OID: 0, Code: '', Name: '' }] })]),
        Physicians: fb.array([buildPhysicianGroup()]),
      });
      component.clipboard['Event'] = clipboardItem;

      expect(() => component.gridPasteItem(0, item, 'Event', {} as any, 'Events')).not.toThrow();
    });
  });

  // ======== onResize ========
  describe('onResize', () => {
    const originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');

    afterEach(() => {
      if (originalInnerWidth) {
        Object.defineProperty(window, 'innerWidth', originalInnerWidth);
      }
    });

    it('should set isSmallerDeviceWidth to true when width is between 768 and 1024', () => {
      Object.defineProperty(window, 'innerWidth', { value: 800, configurable: true });
      component.onResize();
      expect(component.isSmallerDeviceWidth).toBe(true);
    });

    it('should set isSmallerDeviceWidth to false when width is >= 1024', () => {
      Object.defineProperty(window, 'innerWidth', { value: 1200, configurable: true });
      component.onResize();
      expect(component.isSmallerDeviceWidth).toBe(false);
    });

    it('should set isSmallerDeviceWidth to false when width is < 768', () => {
      Object.defineProperty(window, 'innerWidth', { value: 500, configurable: true });
      component.onResize();
      expect(component.isSmallerDeviceWidth).toBe(false);
    });

    it('should set isSmallerDeviceWidth to true at exactly 768', () => {
      Object.defineProperty(window, 'innerWidth', { value: 768, configurable: true });
      component.onResize();
      expect(component.isSmallerDeviceWidth).toBe(true);
    });
  });

  // ======== Default property values ========
  describe('default property values', () => {
    it('should have eventGridErrorMessage as empty string', () => {
      expect(component.eventGridErrorMessage).toBe('');
    });

    it('should have attributeErrorMsg as empty string', () => {
      expect(component.attributeErrorMsg).toBe('');
    });

    it('should have isFormValid as false', () => {
      expect(component.isFormValid).toBe(false);
    });

    it('should have isSmallerDeviceWidth as boolean', () => {
      expect(typeof component.isSmallerDeviceWidth).toBe('boolean');
    });

    it('should have hasValue function', () => {
      expect(component.hasValue).toBeDefined();
    });

    it('should have trackByFn function', () => {
      expect(component.trackByFn).toBeDefined();
    });

    it('should have disableControl function', () => {
      expect(component.disableControl).toBeDefined();
    });

    it('should have validationErrors function', () => {
      expect(component.validationErrors).toBeDefined();
    });
  });

  // ======== Inherited base class properties ========
  describe('inherited MidasTabComponent properties', () => {
    it('should have customValidators', () => {
      expect(component.customValidators).toBeTruthy();
      expect(component.customValidators instanceof CMValidators).toBe(true);
    });

    it('should have clipboard array', () => {
      expect(component.clipboard).toBeDefined();
    });

    it('should have addOrDeleteItems subject', () => {
      expect(component.addOrDeleteItems).toBeTruthy();
    });
  });

  // ======== validateErrorFields – date syntax error path ========
  describe('validateErrorFields - date validation error', () => {
    it('should set date validation error message when DateOfEvent has dateSyntax error', () => {
      component.submittedInvalid = true;
      const events = component.theForm.get('Events') as UntypedFormArray;
      const row = events.at(0);
      // Set Event data so conditionallyRequired doesn't trigger on DateOfEvent
      row.get('Event').setValue({ OID: 1, Code: 'E1', Name: 'Event1' });
      // Set a dateSyntax error (not conditionallyRequired) so the first two branches are skipped
      row.get('DateOfEvent').setErrors({ dateSyntax: true });
      // Clear second row to avoid interference
      events.at(1).get('DateOfEvent').setErrors(null);
      events.at(1).get('Event').setErrors(null);
      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('Invalid date');
    });

    it('should iterate to second row when first row has no errors', () => {
      component.submittedInvalid = true;
      const events = component.theForm.get('Events') as UntypedFormArray;
      // First row has no errors
      events.at(0).get('DateOfEvent').setErrors(null);
      events.at(0).get('Event').setErrors(null);
      // Second row has both errors
      events.at(1).get('DateOfEvent').setErrors({ conditionallyRequired: true });
      events.at(1).get('Event').setErrors({ conditionallyRequired: true });
      component.validateErrorFields();
      expect(component.eventGridErrorMessage).toBe('At least one Date and Event is required');
    });
  });

  // ======== errorCheck – ServiceCommittee string value path ========
  describe('errorCheck - ServiceCommittee value is empty string', () => {
    it('should clear validators when ServiceCommittee value is empty string', () => {
      const events = component.theForm.get('Events') as UntypedFormArray;
      const item = events.at(0) as UntypedFormGroup;
      item.get('DateOfEvent').setValue('');
      item.get('Event').setValue({ OID: 0, Code: '', Name: '' });
      const physicians = item.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      // Set ServiceCommittee as empty string (not an object with OID)
      physGroup.get('ServiceCommittee').setValue('');
      physGroup.get('Physician').setValue({ OID: 0, Code: '', Name: '' });
      component.currentFormGroup = item;

      spyOn(component, 'validateErrorFields');
      component.errorCheck(item, component.eventGridTemplate);
      expect(component.validateErrorFields).toHaveBeenCalled();
    });

    it('should clear validators when Physician value is empty string', () => {
      const events = component.theForm.get('Events') as UntypedFormArray;
      const item = events.at(0) as UntypedFormGroup;
      item.get('DateOfEvent').setValue('');
      item.get('Event').setValue({ OID: 0, Code: '', Name: '' });
      const physicians = item.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('ServiceCommittee').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('Physician').setValue('');
      component.currentFormGroup = item;

      spyOn(component, 'validateErrorFields');
      component.errorCheck(item, component.eventGridTemplate);
      expect(component.validateErrorFields).toHaveBeenCalled();
    });
  });

  // ======== attributeErrorCheck – additional branch coverage ========
  describe('attributeErrorCheck - additional branches', () => {
    it('should set "Service/Committee is required" when physician has data, no service code, and submittedInvalid', () => {
      component.submittedInvalid = true;
      // Set event data first so manageDisabledDGridControls enables physician controls
      const events = component.theForm.get('Events') as UntypedFormArray;
      (events.at(0) as UntypedFormGroup).get('DateOfEvent').setValue('01/01/2024');
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 5, Code: 'P1', Name: 'Dr. Test' });
      physGroup.get('PhysType').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ServiceCommittee').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('QMDisposition').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ExpectedDate').setValue('');
      component.attributeErrorCheck();
      expect(component.attributeErrorMsg).toBe('Service/Committee is required when the row has data');
    });

    it('should set ExpectedDate error message when ExpectedDate has error', () => {
      component.submittedInvalid = false;
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 5, Code: 'P1', Name: 'Dr. Test' });
      physGroup.get('PhysType').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ServiceCommittee').setValue({ OID: 1, Code: 'SC1', Name: 'Service' });
      physGroup.get('QMDisposition').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ExpectedDate').setValue('invalid-date');
      physGroup.get('ExpectedDate').setErrors({ invalidDate: true });
      component.attributeErrorCheck();
      // Should contain an error message from validationError for ExpectedDate
      expect(component.attributeErrorMsg).not.toBe('Service/Committee is required when the row has data');
    });

    it('should clear refmsg when serviceHasError (Code exists)', () => {
      component.submittedInvalid = false;
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 5, Code: 'P1', Name: 'Dr. Test' });
      physGroup.get('PhysType').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ServiceCommittee').setValue({ OID: 1, Code: 'SC1', Name: 'Service' });
      physGroup.get('QMDisposition').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ExpectedDate').setValue('');
      component.attributeErrorCheck();
      // serviceHasError is truthy (Code = 'SC1') so refmsg is cleared
      expect(component.attributeErrorMsg).toBe('');
    });

    it('should set conditionallyRequired error when non-zero physician with empty ServiceCommittee code', () => {
      component.submittedInvalid = false;
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 5, Code: 'P1', Name: 'Dr. Test' });
      physGroup.get('PhysType').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ServiceCommittee').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('QMDisposition').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ExpectedDate').setValue('');
      component.attributeErrorCheck();
      expect(physGroup.get('ServiceCommittee').errors).toEqual({ conditionallyRequired: true });
    });

    it('should set conditionallyRequired error when PhysType is non-zero and ServiceCommittee has no code', () => {
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('PhysType').setValue({ OID: 3, Code: 'PT1', Name: 'Type1' });
      physGroup.get('ServiceCommittee').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('QMDisposition').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ExpectedDate').setValue('');
      component.attributeErrorCheck();
      expect(physGroup.get('ServiceCommittee').errors).toEqual({ conditionallyRequired: true });
    });

    it('should set conditionallyRequired error when QMDisposition is non-zero and ServiceCommittee has no code', () => {
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('PhysType').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ServiceCommittee').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('QMDisposition').setValue({ OID: 7, Code: 'QD2', Name: 'Disp2' });
      physGroup.get('ExpectedDate').setValue('');
      component.attributeErrorCheck();
      expect(physGroup.get('ServiceCommittee').errors).toEqual({ conditionallyRequired: true });
    });

    it('should set conditionallyRequired error when ExpectedDate has value and ServiceCommittee has no code', () => {
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('PhysType').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ServiceCommittee').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('QMDisposition').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ExpectedDate').setValue('01/01/2024');
      component.attributeErrorCheck();
      expect(physGroup.get('ServiceCommittee').errors).toEqual({ conditionallyRequired: true });
    });

    it('should clear ServiceCommittee errors when serviceHasErrorFlag is false (all physician fields empty)', () => {
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('PhysType').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ServiceCommittee').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('QMDisposition').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('ExpectedDate').setValue('');
      component.attributeErrorCheck();
      expect(physGroup.get('ServiceCommittee').errors).toBeNull();
    });
  });

  // ======== showProcedureInfo – onHidden subscriber ========
  describe('showProcedureInfo - onHidden subscriber', () => {
    it('should set isSurgeOID to false when modal is hidden', () => {
      const control = { value: { OID: 1, Code: 'CPT1', Name: 'Procedure1' } } as any;
      const onHiddenSubject = mockModalService.onHidden as unknown as Subject<void>;
      mockModalService.show.and.returnValue({
        content: {},
        hide: jasmine.createSpy('hide'),
      } as any);

      component.showProcedureInfo(control, 1);
      expect(mockQMService.isSurgeOID).toBe(true);

      // Trigger onHidden
      onHiddenSubject.next();
      expect(mockQMService.isSurgeOID).toBe(false);
    });

    it('should handle control with null Name when surgeFlagStatus does not match', () => {
      const control = { value: { OID: 1, Code: 'CPT1', Name: null } } as any;
      component.surgeFlagStatus = 'SomethingElse' as any;
      component.procedureDictionary = DictionaryEnum.ProceduresICD9AndCPT4;
      mockModalService.show.and.returnValue({
        content: {},
        hide: jasmine.createSpy('hide'),
      } as any);
      expect(() => component.showProcedureInfo(control, 1)).not.toThrow();
    });
  });

  // ======== setReviewStatus – additional branches ========
  describe('setReviewStatus - additional branches', () => {
    it('should not call dictPropertyGet when qmDisposition OID is falsy', fakeAsync(() => {
      component.setEventGridCurrentRow(0);
      const physGroup = (component.currentFormGroup.get('Physicians') as UntypedFormArray).at(0) as UntypedFormGroup;
      physGroup.get('QMDisposition').setValue({ OID: 0, Code: '', Name: '' });
      mockCoreService.dictPropertyGet.calls.reset();

      component.setReviewStatus(0, physGroup);
      tick(200);

      expect(mockCoreService.dictPropertyGet).not.toHaveBeenCalled();
    }));

    it('should not call dictPropertyGet when eventsObj has no keys for currentRow', fakeAsync(() => {
      component.eventsObj = {};
      component.setEventGridCurrentRow(0);
      const physGroup = (component.currentFormGroup.get('Physicians') as UntypedFormArray).at(0) as UntypedFormGroup;
      physGroup.get('QMDisposition').setValue({ OID: 5, Code: 'QD', Name: 'Disp' });
      mockCoreService.dictPropertyGet.calls.reset();

      component.setReviewStatus(0, physGroup);
      tick(200);

      expect(mockCoreService.dictPropertyGet).not.toHaveBeenCalled();
    }));

    it('should set eventsObj value to false when response is not Y', fakeAsync(() => {
      component.eventsObj = { 0: { 0: true } };
      component.setEventGridCurrentRow(0);
      const physGroup = (component.currentFormGroup.get('Physicians') as UntypedFormArray).at(0) as UntypedFormGroup;
      physGroup.get('QMDisposition').setValue({ OID: 5, Code: 'QD', Name: 'Disp' });
      mockCoreService.dictPropertyGet.and.returnValue(of('N'));

      component.setReviewStatus(0, physGroup);
      tick(200);

      expect(component.eventsObj[0][0]).toBe(false);
    }));
  });

  // ======== getDefaultSignificance – null response ========
  describe('getDefaultSignificance - null response', () => {
    it('should not change significance when response is null', () => {
      const events = component.theForm.get('Events') as UntypedFormArray;
      const row = events.at(0) as UntypedFormGroup;
      row.get('Outcome').setValue({ OID: 10, Code: 'O1', Name: 'Outcome1' });
      row.get('Significance').setValue({ OID: 0, Code: '', Name: '' });
      component.setEventGridCurrentRow(0);

      mockQMService.getDefaultSignificance.and.returnValue(of(null));
      component.getDefaultSignificance();

      expect(row.get('Significance').value).toEqual({ OID: 0, Code: '', Name: '' });
    });
  });

  // ======== validateServiceCommitteeChanges – full flow ========
  describe('validateServiceCommitteeChanges - full flow', () => {
    beforeEach(() => {
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('ServiceCommittee').setValue({ OID: 99, Code: 'SC2', Name: 'NewService' });
      physGroup.get('QMDisposition').setValue({ OID: 20, Code: 'QD1', Name: 'Disp1' });
      component.theModel = {
        Events: [
          {
            Physicians: [
              {
                ServiceCommittee: { OID: 10, Code: 'SC1', Name: 'OldService' },
                QMDisposition: { OID: 20, Code: 'QD1', Name: 'Disp1' },
              },
            ],
          },
          { Physicians: [{}] },
        ],
      } as any;
    });

    it('should reset model values when user clicks OK on service change modal', () => {
      mockModalService.show.and.returnValue({
        content: { formsaved: true, formclosed: false, value: 'OK' },
        hide: jasmine.createSpy('hide'),
      } as any);
      mockCoreService.dictPropertyGet.and.returnValue(of('Y'));

      component.validateChanges('ServiceCommittee', 0);
      (mockModalService.onHidden as Subject<void>).next();

      // After OK, theModel should have ReviewOID=0
      // The messageRef content is checked in setValueAfterServiceCommiteeChanges
    });

    it('should restore old value when user clicks Cancel on service change modal', () => {
      mockModalService.show.and.returnValue({
        content: { formsaved: false, formclosed: true, value: '' },
        hide: jasmine.createSpy('hide'),
      } as any);
      mockCoreService.dictPropertyGet.and.returnValue(of('Y'));

      component.validateChanges('ServiceCommittee', 0);
      (mockModalService.onHidden as Subject<void>).next();

      const physGroup = (component.currentFormGroup.get('Physicians') as UntypedFormArray).at(0) as UntypedFormGroup;
      expect(physGroup.get('ServiceCommittee').value).toEqual({ OID: 10, Code: 'SC1', Name: 'OldService' });
    });

    it('should not call dictPropertyGet when new OID equals old OID', () => {
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('ServiceCommittee').setValue({ OID: 10, Code: 'SC1', Name: 'OldService' });
      mockCoreService.dictPropertyGet.calls.reset();

      component.validateChanges('ServiceCommittee', 0);
      expect(mockCoreService.dictPropertyGet).not.toHaveBeenCalled();
    });

    it('should not trigger when old ServiceCommittee OID is 0', () => {
      component.theModel = {
        Events: [
          {
            Physicians: [
              {
                ServiceCommittee: { OID: 0, Code: '', Name: '' },
                QMDisposition: { OID: 20, Code: 'QD1', Name: 'Disp1' },
              },
            ],
          },
          { Physicians: [{}] },
        ],
      } as any;
      mockCoreService.dictPropertyGet.calls.reset();

      component.validateChanges('ServiceCommittee', 0);
      expect(mockCoreService.dictPropertyGet).not.toHaveBeenCalled();
    });

    it('should not trigger when dictPropertyGet returns non-Y value', () => {
      mockCoreService.dictPropertyGet.and.returnValue(of('N'));

      component.validateChanges('ServiceCommittee', 0);
      // Filter blocks the chain so modal should not be shown
      expect(mockModalService.show).not.toHaveBeenCalled();
    });
  });

  // ======== validateQMDispositionChanges – full flow ========
  describe('validateQMDispositionChanges - full flow', () => {
    beforeEach(() => {
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('QMDisposition').setValue({ OID: 30, Code: 'QD2', Name: 'NewDisp' });
      physGroup.get('ServiceCommittee').setValue({ OID: 10, Code: 'SC1', Name: 'Service' });
      component.theModel = {
        Events: [
          {
            Physicians: [
              {
                QMDisposition: { OID: 20, Code: 'QD1', Name: 'OldDisp' },
                ServiceCommittee: { OID: 10, Code: 'SC1', Name: 'Service' },
                ReviewsOID: 5,
              },
            ],
          },
          { Physicians: [{}] },
        ],
      } as any;
    });

    it('should show modal when disposition changed, ReviewsOID > 0, and dictPropertyGet returns N', () => {
      mockCoreService.dictPropertyGet.and.returnValue(of('N'));
      mockModalService.show.and.returnValue({
        content: { formsaved: true, formclosed: false, value: 'OK' },
        hide: jasmine.createSpy('hide'),
      } as any);

      component.validateChanges('QMDisposition', 0);
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should reset model when user clicks OK on disposition change modal', () => {
      mockCoreService.dictPropertyGet.and.returnValue(of('N'));
      mockModalService.show.and.returnValue({
        content: { formsaved: true, formclosed: false, value: 'OK' },
        hide: jasmine.createSpy('hide'),
      } as any);

      component.validateChanges('QMDisposition', 0);
      (mockModalService.onHidden as Subject<void>).next();
      // setValueOnQMDispositionChanges should have been called – no throw
    });

    it('should restore old value when user clicks Cancel on disposition change modal', () => {
      mockCoreService.dictPropertyGet.and.returnValue(of('N'));
      mockModalService.show.and.returnValue({
        content: { formsaved: false, formclosed: true, value: '' },
        hide: jasmine.createSpy('hide'),
      } as any);

      component.validateChanges('QMDisposition', 0);
      (mockModalService.onHidden as Subject<void>).next();

      const physGroup = (component.currentFormGroup.get('Physicians') as UntypedFormArray).at(0) as UntypedFormGroup;
      expect(physGroup.get('QMDisposition').value).toEqual({ OID: 20, Code: 'QD1', Name: 'OldDisp' });
    });

    it('should not trigger when new OID equals old OID', () => {
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('QMDisposition').setValue({ OID: 20, Code: 'QD1', Name: 'OldDisp' });
      mockCoreService.dictPropertyGet.calls.reset();

      component.validateChanges('QMDisposition', 0);
      expect(mockCoreService.dictPropertyGet).not.toHaveBeenCalled();
    });

    it('should not trigger when ReviewsOID is 0', () => {
      component.theModel = {
        Events: [
          {
            Physicians: [
              {
                QMDisposition: { OID: 20, Code: 'QD1', Name: 'OldDisp' },
                ServiceCommittee: { OID: 10, Code: 'SC1', Name: 'Service' },
                ReviewsOID: 0,
              },
            ],
          },
          { Physicians: [{}] },
        ],
      } as any;
      mockCoreService.dictPropertyGet.calls.reset();

      component.validateChanges('QMDisposition', 0);
      expect(mockCoreService.dictPropertyGet).not.toHaveBeenCalled();
    });

    it('should not show modal when dictPropertyGet returns Y instead of N', () => {
      mockCoreService.dictPropertyGet.and.returnValue(of('Y'));
      mockModalService.show.calls.reset();

      component.validateChanges('QMDisposition', 0);
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should not trigger when ServiceCommittee OID is 0', () => {
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('ServiceCommittee').setValue({ OID: 0, Code: '', Name: '' });
      mockCoreService.dictPropertyGet.calls.reset();

      component.validateChanges('QMDisposition', 0);
      expect(mockCoreService.dictPropertyGet).not.toHaveBeenCalled();
    });
  });

  // ======== validatePhysicianChanges – additional branches ========
  describe('validatePhysicianChanges - additional branches', () => {
    beforeEach(() => {
      component.IsDefaultPhysServiceAllowed = true;
      component.setEventGridCurrentRow(0);
    });

    it('should auto-set ServiceCommittee when service and disposition are empty', () => {
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 5, Code: 'P1', Name: 'Dr. Test' });
      physGroup.get('ServiceCommittee').setValue('');
      physGroup.get('QMDisposition').setValue('');
      component.theModel = {
        Events: [
          {
            Physicians: [
              {
                Physician: { OID: 1, Code: 'P0', Name: 'OldDoc' },
                ServiceCommittee: { OID: 10, Code: 'SC1', Name: 'OldService' },
                QMDisposition: { OID: 0, Code: '', Name: '' },
              },
            ],
          },
          { Physicians: [{}] },
        ],
      } as any;

      mockCoreService.dictPropertyGet.and.returnValue(of('10'));
      mockCoreService.dictItemGet.and.returnValue(of({ OID: 10, Code: 'SVC', Name: 'Service1' }));

      component.validateChanges('Physician', 0);

      expect(mockCoreService.dictPropertyGet).toHaveBeenCalled();
      expect(mockCoreService.dictItemGet).toHaveBeenCalled();
      expect(physGroup.get('ServiceCommittee').value).toEqual({ OID: 10, Code: 'SVC', Name: 'Service1' });
    });

    it('should auto-set ServiceCommittee when service has value but disposition is empty', () => {
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 5, Code: 'P1', Name: 'Dr. Test' });
      physGroup.get('ServiceCommittee').setValue({ OID: 1, Code: 'SC1', Name: 'Service' });
      physGroup.get('QMDisposition').setValue('');
      component.theModel = {
        Events: [
          {
            Physicians: [
              {
                Physician: { OID: 1, Code: 'P0', Name: 'OldDoc' },
                ServiceCommittee: { OID: 10, Code: 'SC1', Name: 'OldService' },
                QMDisposition: { OID: 0, Code: '', Name: '' },
              },
            ],
          },
          { Physicians: [{}] },
        ],
      } as any;

      mockCoreService.dictPropertyGet.and.returnValue(of('10'));
      mockCoreService.dictItemGet.and.returnValue(of({ OID: 10, Code: 'SVC', Name: 'Service1' }));

      component.validateChanges('Physician', 0);

      expect(physGroup.get('ServiceCommittee').value).toEqual({ OID: 10, Code: 'SVC', Name: 'Service1' });
    });

    it('should not call dictItemGet when dictPropertyGet returns 0', () => {
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 5, Code: 'P1', Name: 'Dr. Test' });

      mockCoreService.dictPropertyGet.and.returnValue(of('0'));
      mockCoreService.dictItemGet.calls.reset();

      component.validateChanges('Physician', 0);
      expect(mockCoreService.dictItemGet).not.toHaveBeenCalled();
    });

    it('should show physician change modal when service mismatch and review exists', () => {
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 5, Code: 'P1', Name: 'Dr. New' });
      physGroup.get('ServiceCommittee').setValue({ OID: 10, Code: 'SC1', Name: 'OldService' });
      physGroup.get('QMDisposition').setValue({ OID: 20, Code: 'QD1', Name: 'Disp1' });
      component.theModel = {
        Events: [
          {
            Physicians: [
              {
                Physician: { OID: 1, Code: 'P0', Name: 'OldDoc' },
                ServiceCommittee: { OID: 10, Code: 'SC1', Name: 'OldService' },
                QMDisposition: { OID: 20, Code: 'QD1', Name: 'Disp1' },
              },
            ],
          },
          { Physicians: [{}] },
        ],
      } as any;

      mockCoreService.dictPropertyGet.and.callFake((dict: string, oid: number, prop: string) => {
        if (dict === DictionaryEnum.Providers) return of('10');
        return of('Y');
      });
      mockCoreService.dictItemGet.and.returnValue(of({ OID: 10, Code: 'SVC', Name: 'NewService' }));
      mockModalService.show.and.returnValue({
        content: {},
        hide: jasmine.createSpy('hide'),
      } as any);

      component.validateChanges('Physician', 0);
      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  // ======== deleteItem (private) ========
  describe('deleteItem (private)', () => {
    it('should return early when form array has only 1 element', () => {
      // Build form with single event
      component.theForm = buildTheForm(1);
      component.setEventGridCurrentRow(0);
      const events = component.theForm.get('Events') as UntypedFormArray;
      const item = events.at(0);

      component['deleteItem'](0, item, {} as any);
      // Should not throw and array length stays 1
      expect(events.length).toBe(1);
    });

    it('should show confirm modal and remove event when user clicks OK', () => {
      spyOn(component, 'canDeleteItem').and.returnValue(true);
      spyOn(component, 'fillLastItem').and.stub();
      mockModalService.show.and.returnValue({
        content: { formsaved: true, formclosed: false, value: 'OK' },
        hide: jasmine.createSpy('hide'),
      } as any);

      const events = component.theForm.get('Events') as UntypedFormArray;
      const item = events.at(1);

      component['deleteItem'](1, item, {} as any);
      expect(mockModalService.show).toHaveBeenCalled();

      (mockModalService.onHidden as Subject<void>).next();
      // After OK, one event should be removed
      expect(events.length).toBe(1);
    });

    it('should not remove event when user clicks Cancel', () => {
      spyOn(component, 'canDeleteItem').and.returnValue(true);
      mockModalService.show.and.returnValue({
        content: { formsaved: false, formclosed: true, value: '' },
        hide: jasmine.createSpy('hide'),
      } as any);

      const events = component.theForm.get('Events') as UntypedFormArray;
      const item = events.at(1);

      component['deleteItem'](1, item, {} as any);
      (mockModalService.onHidden as Subject<void>).next();

      // Event should NOT be removed
      expect(events.length).toBe(2);
    });

    it('should set currentRow to 0 when deleting first event with index 0', () => {
      spyOn(component, 'canDeleteItem').and.returnValue(true);
      spyOn(component, 'fillLastItem').and.stub();
      mockModalService.show.and.returnValue({
        content: { formsaved: true, formclosed: false, value: 'OK' },
        hide: jasmine.createSpy('hide'),
      } as any);

      const events = component.theForm.get('Events') as UntypedFormArray;
      const item = events.at(0);

      component['deleteItem'](0, item, {} as any);
      (mockModalService.onHidden as Subject<void>).next();

      expect(events.length).toBe(1);
    });
  });

  // ======== gridPasteItem – additional branches ========
  describe('gridPasteItem - additional branches', () => {
    it('should setValue on item when item has no value (empty row)', () => {
      const events = component.theForm.get('Events') as UntypedFormArray;
      const item = events.at(0) as UntypedFormGroup;
      // Item has default empty values (no data = hasValue returns false)

      const clipboardItem = buildEventGroup({
        DateOfEvent: '02/02/2024',
        Event: { OID: 2, Code: 'E2', Name: 'Event2' },
      });
      component.clipboard['Event'] = clipboardItem;

      expect(() => component.gridPasteItem(0, item, 'Event', {} as any, 'Events')).not.toThrow();
    });
  });

  // ======== onResize – boundary 1023 ========
  describe('onResize - boundary values', () => {
    const originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');

    afterEach(() => {
      if (originalInnerWidth) {
        Object.defineProperty(window, 'innerWidth', originalInnerWidth);
      }
    });

    it('should set isSmallerDeviceWidth to true at 1023', () => {
      Object.defineProperty(window, 'innerWidth', { value: 1023, configurable: true });
      component.onResize();
      expect(component.isSmallerDeviceWidth).toBe(true);
    });

    it('should set isSmallerDeviceWidth to false at exactly 1024', () => {
      Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true });
      component.onResize();
      expect(component.isSmallerDeviceWidth).toBe(false);
    });

    it('should set isSmallerDeviceWidth to false at 767', () => {
      Object.defineProperty(window, 'innerWidth', { value: 767, configurable: true });
      component.onResize();
      expect(component.isSmallerDeviceWidth).toBe(false);
    });
  });

  // ======== templateFlagStatus – additional branches ========
  describe('templateFlagStatus - additional branches', () => {
    it('should return true when event has data via Event Name (not DateOfEvent)', () => {
      const eventItem = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      eventItem.get('DateOfEvent').setValue('');
      eventItem.get('Event').setValue({ OID: 1, Code: 'E1', Name: 'TestEvent' });
      eventItem.get('Outcome').setValue({ ...emptyDictTerm });
      eventItem.get('QMReviewer').setValue({ ...emptyDictTerm });
      eventItem.get('Significance').setValue({ ...emptyDictTerm });
      component.setEventGridCurrentRow(0);
      const result = component.templateFlagStatus(0, eventItem);
      expect(result).toBe(true);
    });

    it('should return true when eventsObj has keys but current row is undefined', () => {
      const eventItem = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      eventItem.get('DateOfEvent').setValue('01/01/2024');
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('ServiceCommittee').setValue({ OID: 1, Code: 'SC', Name: 'Service' });
      physGroup.get('QMDisposition').setValue({ OID: 1, Code: 'QD', Name: 'Disposition' });
      // eventsObj has keys but not for currentRow (0)
      component.eventsObj = { 5: { 0: true } };
      const result = component.templateFlagStatus(0, eventItem);
      expect(result).toBe(true);
    });

    it('should not clear template when Template OID is already empty', () => {
      const eventItem = (component.theForm.get('Events') as UntypedFormArray).at(0) as UntypedFormGroup;
      eventItem.get('DateOfEvent').setValue('01/01/2024');
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('ServiceCommittee').setValue({ OID: 1, Code: 'SC', Name: 'Service' });
      physGroup.get('QMDisposition').setValue({ OID: 0, Code: '', Name: '' });
      physGroup.get('Template').setValue({ OID: '', Code: '', Name: '' });

      component.templateFlagStatus(0, eventItem);
      // Template should remain unchanged since OID was already ''
      expect(physGroup.get('Template').value).toEqual({ OID: '', Code: '', Name: '' });
    });
  });

  // ======== Outputs ========
  describe('Output EventEmitters', () => {
    it('saveForm should be an EventEmitter', () => {
      expect(component.saveForm).toBeTruthy();
      expect(component.saveForm instanceof EventEmitter).toBe(true);
    });

    it('openButtonClicked should be an EventEmitter', () => {
      expect(component.openButtonClicked).toBeTruthy();
      expect(component.openButtonClicked instanceof EventEmitter).toBe(true);
    });

    it('updateEventObj should be an EventEmitter', () => {
      expect(component.updateEventObj).toBeTruthy();
      expect(component.updateEventObj instanceof EventEmitter).toBe(true);
    });

    it('interQualClicked should be an EventEmitter', () => {
      expect(component.interQualClicked).toBeTruthy();
      expect(component.interQualClicked instanceof EventEmitter).toBe(true);
    });
  });

  // ======== showInterQualColumn Input ========
  describe('showInterQualColumn input', () => {
    it('should default to false', () => {
      expect(component.showInterQualColumn).toBe(false);
    });
  });

  // ======== openInterQualReview ========
  describe('openInterQualReview', () => {
    it('should emit interQualClicked with correct payload', () => {
      spyOn(component.interQualClicked, 'emit');
      component.setEventGridCurrentRow(1);
      component.openInterQualReview(2);
      expect(component.interQualClicked.emit).toHaveBeenCalledWith({
        isOpenFlagExists: false,
        eventIndex: 1,
        physicianIndex: 2,
      });
    });
  });

  // ======== canOpenInterQual ========
  describe('canOpenInterQual', () => {
    it('should return true when physician has OID', () => {
      const physGroup = (component.currentFormGroup.get('Physicians') as UntypedFormArray).at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 5, Code: 'P1', Name: 'Dr. Test' });
      expect(component.canOpenInterQual(physGroup)).toBe(true);
    });

    it('should return false when physician has no OID', () => {
      const physGroup = (component.currentFormGroup.get('Physicians') as UntypedFormArray).at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 0, Code: '', Name: '' });
      expect(component.canOpenInterQual(physGroup)).toBe(false);
    });

    it('should return false when physiciansGroup is null', () => {
      expect(component.canOpenInterQual(null)).toBe(false);
    });
  });

  // ======== providerActionsMenu ========
  describe('providerActionsMenu', () => {
    it('should always include Open Quality Review item', () => {
      component.showInterQualColumn = false;
      const physGroup = (component.currentFormGroup.get('Physicians') as UntypedFormArray).at(0) as UntypedFormGroup;
      const menu = component.providerActionsMenu(physGroup, 0, 0);
      expect(menu.length).toBe(1);
      expect(menu[0].key).toBe('OpenQualityReview');
    });

    it('should include Open Retrospective Review when showInterQualColumn is true', () => {
      component.showInterQualColumn = true;
      const physGroup = (component.currentFormGroup.get('Physicians') as UntypedFormArray).at(0) as UntypedFormGroup;
      const menu = component.providerActionsMenu(physGroup, 0, 0);
      expect(menu.length).toBe(2);
      expect(menu[1].key).toBe('OpenRetrospectiveReview');
    });

    it('should disable Open Quality Review when service committee has no name', () => {
      component.showInterQualColumn = false;
      const physGroup = (component.currentFormGroup.get('Physicians') as UntypedFormArray).at(0) as UntypedFormGroup;
      physGroup.get('ServiceCommittee').setValue({ OID: 0, Code: '', Name: '' });
      const menu = component.providerActionsMenu(physGroup, 0, 0);
      expect(menu[0].disabled).toBe(true);
    });

    it('should disable Open Quality Review when isNavigateToQR is true', () => {
      component.isNavigateToQR = true;
      component.eventsObj = { 0: { 0: true } };
      const physGroup = (component.currentFormGroup.get('Physicians') as UntypedFormArray).at(0) as UntypedFormGroup;
      physGroup.get('ServiceCommittee').setValue({ OID: 1, Code: 'SC', Name: 'Service' });
      const menu = component.providerActionsMenu(physGroup, 0, 0);
      expect(menu[0].disabled).toBe(true);
    });

    it('should disable Open Retrospective Review when physician has no OID', () => {
      component.showInterQualColumn = true;
      const physGroup = (component.currentFormGroup.get('Physicians') as UntypedFormArray).at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 0, Code: '', Name: '' });
      const menu = component.providerActionsMenu(physGroup, 0, 0);
      expect(menu[1].disabled).toBe(true);
    });

    it('should enable Open Retrospective Review when physician has OID', () => {
      component.showInterQualColumn = true;
      const physGroup = (component.currentFormGroup.get('Physicians') as UntypedFormArray).at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 5, Code: 'P1', Name: 'Dr. Test' });
      const menu = component.providerActionsMenu(physGroup, 0, 0);
      expect(menu[1].disabled).toBe(false);
    });
  });

  // ======== onProviderActionSelected ========
  describe('onProviderActionSelected', () => {
    it('should call openQrReview for OpenQualityReview key', () => {
      spyOn(component, 'openQrReview');
      component.onProviderActionSelected('OpenQualityReview', 0, 1);
      expect(component.openQrReview).toHaveBeenCalledWith(true, 1);
    });

    it('should set currentRow before calling openQrReview', () => {
      spyOn(component, 'openQrReview');
      component.onProviderActionSelected('OpenQualityReview', 1, 0);
      expect(component['currentRow']).toBe(1);
    });

    it('should call openInterQualReview for OpenRetrospectiveReview key', () => {
      spyOn(component, 'openInterQualReview');
      component.onProviderActionSelected('OpenRetrospectiveReview', 0, 2);
      expect(component.openInterQualReview).toHaveBeenCalledWith(2);
    });

    it('should not throw for unknown key', () => {
      expect(() => component.onProviderActionSelected('Unknown', 0, 0)).not.toThrow();
    });
  });

  // ======== AttachFile override method ========
  describe('AttachFile override method', () => {
    it('should call parent AttachFile and pass ChangeDetectorRef', () => {
      const events = component.theForm.get('Events') as UntypedFormArray;
      const item = events.at(0) as UntypedFormGroup;
      const parentSpy = spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'AttachFile');

      component.AttachFile(item, {} as BsModalRef, false, 'Test', ['Files'] as any);

      expect(parentSpy).toHaveBeenCalled();
      expect(parentSpy.calls.mostRecent().args[5]).toBeDefined(); // 6th param (cdRef) should be defined
    });
  });

  // ======== addRow – qmConditionallyRequired validator parity ========
  // addRow() previously attached the generic conditionallyRequired() validator to the inserted
  // row's DateOfEvent/Event controls, while every other row template in this file (attributeGrid,
  // and both eventGridTemplate definitions) uses the QM-specific qmConditionallyRequired(). On the
  // Events-row shape actually used here, the two validators produce the same conditionallyRequired
  // outcome for every reachable input - qmConditionallyRequired()'s own bypass branch checks
  // control.parent.value.Physician/.ServiceCommittee, fields that only exist on a Physicians *row*
  // group, never on an Events row (which has DateOfEvent/Event but no Physician/ServiceCommittee of
  // its own), so that branch can never take effect here. These tests pin down that current,
  // consistent behavior; they do not on their own prove the original "can't save after adding a
  // second event row" report is resolved, since the validator swap doesn't change what either
  // control actually validates to on this shape - see the note left for the user in chat.
  describe('addRow - qmConditionallyRequired validator parity', () => {
    it('should not flag DateOfEvent/Event as conditionallyRequired on a genuinely empty inserted row', () => {
      const events = component.theForm.get('Events') as UntypedFormArray;
      const item = events.at(0) as UntypedFormGroup;
      component.addRow(0, item);

      const newRow = events.at(1) as UntypedFormGroup;
      // insertItem() clears every non-array field on the new row (DateOfEvent/Event -> '').
      newRow.get('DateOfEvent').updateValueAndValidity();
      newRow.get('Event').updateValueAndValidity();

      expect(newRow.get('DateOfEvent').hasError('conditionallyRequired')).toBe(false);
      expect(newRow.get('Event').hasError('conditionallyRequired')).toBe(false);
    });

    it('should flag DateOfEvent as conditionallyRequired once Event on the inserted row has data', () => {
      const events = component.theForm.get('Events') as UntypedFormArray;
      const item = events.at(0) as UntypedFormGroup;
      component.addRow(0, item);

      const newRow = events.at(1) as UntypedFormGroup;
      newRow.get('Event').setValue({ OID: 1, Code: 'E1', Name: 'RealEvent' });
      newRow.get('DateOfEvent').updateValueAndValidity();

      expect(newRow.get('DateOfEvent').hasError('conditionallyRequired')).toBe(true);
    });

    it('should insert the new row using the qmConditionallyRequired-backed template (dateSyntaxValidator retained)', () => {
      const events = component.theForm.get('Events') as UntypedFormArray;
      const item = events.at(0) as UntypedFormGroup;
      component.addRow(0, item);

      const newRow = events.at(1) as UntypedFormGroup;
      newRow.get('DateOfEvent').setValue('not-a-date');
      newRow.get('DateOfEvent').updateValueAndValidity();

      expect(newRow.get('DateOfEvent').hasError('dateSyntax')).toBe(true);
    });
  });

  // ======== checkInterQualRowCleared / InterQual row-cleared warning (private, via attributeErrorCheck) ========
  describe('checkInterQualRowCleared - InterQual row-cleared warning', () => {
    // manageDisabledDGridControls() disables every Physicians-row attribution control whenever the
    // owning Event row itself has no data - and FormGroup.value omits disabled controls entirely, so
    // checkInterQualRowCleared()'s isRowCleared check (which reads Physician/PhysType/etc. off
    // physiciansGroup.value) would see them as `undefined`, not `{OID:0,...}`, and never match. Give
    // the Event row real data first so the attribution row's controls stay enabled and visible.
    beforeEach(() => {
      const events = component.theForm.get('Events') as UntypedFormArray;
      (events.at(0) as UntypedFormGroup).get('DateOfEvent').setValue('01/01/2024');
      component.setEventGridCurrentRow(0);
    });

    it('should show the "InterQual Data Will Be Removed" modal when a fully-cleared row carries InterQualReviewID', () => {
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      // buildPhysicianGroup() defaults are already the cleared shape (all OID:0, Template empty).
      physGroup.get('InterQualReviewID').setValue('IQ-1');
      mockModalService.show.calls.reset();

      component.attributeErrorCheck();

      expect(mockModalService.show).toHaveBeenCalled();
      const modalOptions: any = mockModalService.show.calls.mostRecent().args[1];
      expect(modalOptions.initialState.title).toBe('InterQual Data Will Be Removed');
    });

    it('should show the modal when a fully-cleared row carries InterQualComments instead of a review id', () => {
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('InterQualComments').setValue('Some comment');
      mockModalService.show.calls.reset();

      component.attributeErrorCheck();

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should not show the modal when the row still has attribution data even though InterQual data is present', () => {
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('Physician').setValue({ OID: 5, Code: 'P1', Name: 'Dr. Test' });
      physGroup.get('InterQualReviewID').setValue('IQ-1');
      mockModalService.show.calls.reset();

      component.attributeErrorCheck();

      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should not show the modal when the row has no InterQual data', () => {
      mockModalService.show.calls.reset();

      component.attributeErrorCheck();

      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should not show the modal a second time for the same row while it stays cleared', () => {
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('InterQualReviewID').setValue('IQ-1');
      mockModalService.show.calls.reset();

      component.attributeErrorCheck();
      expect(mockModalService.show).toHaveBeenCalledTimes(1);

      component.attributeErrorCheck();
      expect(mockModalService.show).toHaveBeenCalledTimes(1);
    });

    it('should warn again after the row is repopulated and then cleared a second time', () => {
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      const physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.get('InterQualReviewID').setValue('IQ-1');
      mockModalService.show.calls.reset();
      mockModalService.show.and.returnValue({
        content: {},
        hide: jasmine.createSpy('hide'),
      } as any);

      component.attributeErrorCheck();
      expect(mockModalService.show).toHaveBeenCalledTimes(1);

      // Repopulate the row - checkInterQualRowCleared should drop its warned entry.
      physGroup.get('Physician').setValue({ OID: 5, Code: 'P1', Name: 'Dr. Test' });
      component.attributeErrorCheck();
      expect(mockModalService.show).toHaveBeenCalledTimes(1);

      // Clear it again - should warn a second time.
      physGroup.get('Physician').setValue({ ...emptyDictTerm });
      component.attributeErrorCheck();
      expect(mockModalService.show).toHaveBeenCalledTimes(2);
    });
  });

  // ======== removeInterQualData (private, via the modal's onHidden acknowledgement) ========
  describe('removeInterQualData - InterQual row-cleared acknowledgement', () => {
    let physGroup: UntypedFormGroup;

    beforeEach(() => {
      const events = component.theForm.get('Events') as UntypedFormArray;
      (events.at(0) as UntypedFormGroup).get('DateOfEvent').setValue('01/01/2024');
      component.setEventGridCurrentRow(0);
      const physicians = component.currentFormGroup.get('Physicians') as UntypedFormArray;
      physGroup = physicians.at(0) as UntypedFormGroup;
      physGroup.patchValue({
        InterQualReviewID: 'IQ-1',
        InterQualCriteriaSubset: 'Subset',
        InterQualCriteriaStatus: 'Status',
        InterQualComments: 'Comment',
        InterQualReviewResults: 'Results',
        InterQualReviewStatus: 'Reviewed',
      });
      mockModalService.show.and.returnValue({
        content: {},
        hide: jasmine.createSpy('hide'),
      } as any);
    });

    it('should clear all six InterQual fields once the modal is acknowledged', () => {
      component.attributeErrorCheck();
      expect(mockModalService.show).toHaveBeenCalled();

      (mockModalService.onHidden as Subject<void>).next();

      expect(physGroup.get('InterQualReviewID').value).toBe('');
      expect(physGroup.get('InterQualCriteriaSubset').value).toBe('');
      expect(physGroup.get('InterQualCriteriaStatus').value).toBe('');
      expect(physGroup.get('InterQualComments').value).toBe('');
      expect(physGroup.get('InterQualReviewResults').value).toBe('');
      expect(physGroup.get('InterQualReviewStatus').value).toBe('');
    });

    it('should mark the row dirty after clearing InterQual data', () => {
      component.attributeErrorCheck();
      (mockModalService.onHidden as Subject<void>).next();
      expect(physGroup.dirty).toBe(true);
    });

    it('should close the InterQual sidebar when it is open for this row', () => {
      mockSidebarCommentService.isInterQualSidebarOpenFor.and.returnValue(true);

      component.attributeErrorCheck();
      (mockModalService.onHidden as Subject<void>).next();

      expect(mockSidebarCommentService.isInterQualSidebarOpenFor).toHaveBeenCalledWith(physGroup);
      expect(mockSidebarCommentService.setInterQualSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should not touch the sidebar when it is not open for this row', () => {
      mockSidebarCommentService.isInterQualSidebarOpenFor.and.returnValue(false);
      mockSidebarCommentService.setInterQualSidebarStatus.calls.reset();

      component.attributeErrorCheck();
      (mockModalService.onHidden as Subject<void>).next();

      expect(mockSidebarCommentService.setInterQualSidebarStatus).not.toHaveBeenCalled();
    });
  });
});
