import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ChangeDetectorRef, EventEmitter, NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject, throwError } from 'rxjs';

import { InterqualReviewComponent } from './interqual-review.component';
import { InterQualIntegrationService, CERMEReviewDone } from 'projects/cm-midas-api';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { INTERQUAL_COMMENTS_MAX_LENGTH } from './interqual-form';

describe('InterqualReviewComponent', () => {
  let component: InterqualReviewComponent;
  let fixture: ComponentFixture<InterqualReviewComponent>;
  let fb: UntypedFormBuilder;
  let mockInterQualService: jasmine.SpyObj<InterQualIntegrationService>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockRulesService: jasmine.SpyObj<RulesService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockCdRef: jasmine.SpyObj<ChangeDetectorRef>;
  let mockSidebarCommentService: jasmine.SpyObj<SidebarCommentsService>;

  function buildPhysicianGroup(overrides: any = {}): UntypedFormGroup {
    return fb.group({
      Physician: [overrides.Physician || { OID: 0, Code: '', Name: '' }],
      InterQualReviewID: [overrides.InterQualReviewID || ''],
      InterQualCriteriaSubset: [overrides.InterQualCriteriaSubset || ''],
      InterQualCriteriaStatus: [overrides.InterQualCriteriaStatus || ''],
      InterQualComments: [overrides.InterQualComments || '', [Validators.maxLength(INTERQUAL_COMMENTS_MAX_LENGTH)]],
      InterQualReviewResults: [overrides.InterQualReviewResults || ''],
      InterQualReviewStatus: [overrides.InterQualReviewStatus || ''],
    });
  }

  beforeEach(async () => {
    fb = new UntypedFormBuilder();

    mockInterQualService = jasmine.createSpyObj('InterQualIntegrationService', ['saveInterQualQMReview']);
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    mockRulesService = jasmine.createSpyObj('RulesService', ['setInterQualValue']);
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast']);
    mockCdRef = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);
    mockSidebarCommentService = jasmine.createSpyObj('SidebarCommentsService', [
      'setInterQualSidebarStatus',
      'getInterQualDetails',
      'notifyInterQualReviewSaved',
    ]);
    // Non-emitting by default - individual tests still set state directly on the component. The
    // constructor subscribes to this in place of the old @Input()s/@ViewChild wiring.
    mockSidebarCommentService.getInterQualDetails.and.returnValue(of());

    await TestBed.configureTestingModule({
      imports: [InterqualReviewComponent, ReactiveFormsModule],
      providers: [
        { provide: InterQualIntegrationService, useValue: mockInterQualService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: RulesService, useValue: mockRulesService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: ChangeDetectorRef, useValue: mockCdRef },
        { provide: SidebarCommentsService, useValue: mockSidebarCommentService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideTemplate(InterqualReviewComponent, '<div></div>')
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(InterqualReviewComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    fixture?.destroy();
  });

  // === Creation ===
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // === Default property values ===
  describe('default properties', () => {
    it('should have encounterOID as 0', () => {
      expect(component.encounterOID).toBe(0);
    });

    it('should have patient as null', () => {
      expect(component.patient).toBeNull();
    });

    it('should have isInquiry as false', () => {
      expect(component.isInquiry).toBeFalse();
    });

    it('should have secureComments as false', () => {
      expect(component.secureComments).toBeFalse();
    });

    it('should have secureOverride as false', () => {
      expect(component.secureOverride).toBeFalse();
    });

    it('should have physicianGroup as null', () => {
      expect(component.physicianGroup).toBeNull();
    });

    it('should have commentsMaxLength set from constant', () => {
      expect(component.commentsMaxLength).toBe(INTERQUAL_COMMENTS_MAX_LENGTH);
    });

    it('should have isSaving as false', () => {
      expect(component.isSaving).toBeFalse();
    });
  });

  // === visible getter ===
  describe('visible', () => {
    it('should return false when physicianGroup is null', () => {
      component.physicianGroup = null;
      expect(component.visible).toBeFalse();
    });

    it('should return true when physicianGroup is set', () => {
      component.physicianGroup = buildPhysicianGroup();
      expect(component.visible).toBeTrue();
    });
  });

  // === open / close ===
  describe('open', () => {
    it('should set physicianGroup', () => {
      const group = buildPhysicianGroup();
      component.open(group);
      expect(component.physicianGroup).toBe(group);
    });

    it('should call setInterQualSidebarStatus with true', () => {
      component.open(buildPhysicianGroup());
      expect(mockSidebarCommentService.setInterQualSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should call detectChanges', () => {
      component.open(buildPhysicianGroup());
      expect(mockCdRef.detectChanges).toHaveBeenCalled();
    });
  });

  describe('close', () => {
    it('should set physicianGroup to null', () => {
      component.physicianGroup = buildPhysicianGroup();
      component.close();
      expect(component.physicianGroup).toBeNull();
    });

    it('should call setInterQualSidebarStatus with false', () => {
      component.close();
      expect(mockSidebarCommentService.setInterQualSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should call detectChanges', () => {
      component.close();
      expect(mockCdRef.detectChanges).toHaveBeenCalled();
    });

    it('should do nothing when InterQualComments is invalid', () => {
      const group = buildPhysicianGroup({ InterQualComments: 'x'.repeat(INTERQUAL_COMMENTS_MAX_LENGTH + 1) });
      component.physicianGroup = group;
      component.close();
      expect(component.physicianGroup).toBe(group);
      expect(mockSidebarCommentService.setInterQualSidebarStatus).not.toHaveBeenCalledWith(false);
    });
  });

  // === hasReview getter ===
  describe('hasReview', () => {
    it('should return false when no review ID', () => {
      component.physicianGroup = buildPhysicianGroup();
      expect(component.hasReview).toBeFalse();
    });

    it('should return true when review ID is set', () => {
      component.physicianGroup = buildPhysicianGroup({ InterQualReviewID: 'abc-123' });
      expect(component.hasReview).toBeTrue();
    });

    it('should return false when physicianGroup is null', () => {
      component.physicianGroup = null;
      expect(component.hasReview).toBeFalse();
    });
  });

  // === hasReopenableReview getter ===
  describe('hasReopenableReview', () => {
    it('should return false when no review ID', () => {
      component.physicianGroup = buildPhysicianGroup();
      expect(component.hasReopenableReview).toBeFalse();
    });

    it('should return true when review ID and status is Completed', () => {
      component.physicianGroup = buildPhysicianGroup({
        InterQualReviewID: 'abc-123',
        InterQualReviewStatus: { Name: 'Completed' },
      });
      expect(component.hasReopenableReview).toBeTrue();
    });

    it('should return true when review ID and status is In Progress', () => {
      component.physicianGroup = buildPhysicianGroup({
        InterQualReviewID: 'abc-123',
        InterQualReviewStatus: { Name: 'In Progress' },
      });
      expect(component.hasReopenableReview).toBeTrue();
    });

    it('should return true when review ID and status is In Primary', () => {
      component.physicianGroup = buildPhysicianGroup({
        InterQualReviewID: 'abc-123',
        InterQualReviewStatus: { Name: 'In Primary' },
      });
      expect(component.hasReopenableReview).toBeTrue();
    });

    it('should return true when review ID and status is Pending Secondary', () => {
      component.physicianGroup = buildPhysicianGroup({
        InterQualReviewID: 'abc-123',
        InterQualReviewStatus: { Name: 'Pending Secondary' },
      });
      expect(component.hasReopenableReview).toBeTrue();
    });

    it('should return false for unknown status', () => {
      component.physicianGroup = buildPhysicianGroup({
        InterQualReviewID: 'abc-123',
        InterQualReviewStatus: { Name: 'Unknown' },
      });
      expect(component.hasReopenableReview).toBeFalse();
    });

    it('should return false when physicianGroup is null', () => {
      component.physicianGroup = null;
      expect(component.hasReopenableReview).toBeFalse();
    });
  });

  // === isReviewCompleted getter ===
  describe('isReviewCompleted', () => {
    it('should return false when no review', () => {
      component.physicianGroup = buildPhysicianGroup();
      expect(component.isReviewCompleted).toBeFalse();
    });

    it('should return true when review status is Completed', () => {
      component.physicianGroup = buildPhysicianGroup({
        InterQualReviewID: 'abc-123',
        InterQualReviewStatus: { Name: 'Completed' },
      });
      expect(component.isReviewCompleted).toBeTrue();
    });

    it('should return false when review status is In Progress', () => {
      component.physicianGroup = buildPhysicianGroup({
        InterQualReviewID: 'abc-123',
        InterQualReviewStatus: { Name: 'In Progress' },
      });
      expect(component.isReviewCompleted).toBeFalse();
    });
  });

  // === commentsMaxLengthError getter ===
  describe('commentsMaxLengthError', () => {
    it('should return empty string when no error', () => {
      component.physicianGroup = buildPhysicianGroup();
      expect(component.commentsMaxLengthError).toBe('');
    });

    it('should return error message when maxlength error exists', () => {
      component.physicianGroup = buildPhysicianGroup();
      component.physicianGroup.get('InterQualComments').setValue('x'.repeat(INTERQUAL_COMMENTS_MAX_LENGTH + 1));
      component.physicianGroup.get('InterQualComments').updateValueAndValidity();
      expect(component.commentsMaxLengthError).toBe(
        `Cannot exceed ${INTERQUAL_COMMENTS_MAX_LENGTH} characters.`
      );
    });

    it('should return empty string when physicianGroup is null', () => {
      component.physicianGroup = null;
      expect(component.commentsMaxLengthError).toBe('');
    });
  });

  // === generateNewReview ===
  describe('generateNewReview', () => {
    it('should call modalService.show', () => {
      component.patient = { Info: { Name: 'Doe, John', Sex: 'M', DOB: '1990-01-01', EncLevelID: '123' } } as any;
      const reviewSaved = new EventEmitter();
      mockModalService.show.and.returnValue({ content: { reviewSaved }, hide: jasmine.createSpy('hide') } as any);
      component.generateNewReview();
      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  // === editReview ===
  describe('editReview', () => {
    it('should use review ID when reopenable', () => {
      component.physicianGroup = buildPhysicianGroup({
        InterQualReviewID: 'abc-123',
        InterQualReviewStatus: { Name: 'Completed' },
      });
      component.patient = { Info: { Name: 'Doe, John', Sex: 'F', DOB: '1990-01-01', EncLevelID: '123' } } as any;
      const reviewSaved = new EventEmitter();
      mockModalService.show.and.returnValue({ content: { reviewSaved }, hide: jasmine.createSpy('hide') } as any);
      component.editReview();
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should use empty string when not reopenable', () => {
      component.physicianGroup = buildPhysicianGroup({
        InterQualReviewID: 'abc-123',
        InterQualReviewStatus: { Name: 'Unknown' },
      });
      component.patient = { Info: { Name: 'Doe, John' } } as any;
      const reviewSaved = new EventEmitter();
      mockModalService.show.and.returnValue({ content: { reviewSaved }, hide: jasmine.createSpy('hide') } as any);
      component.editReview();
      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  // === bookView ===
  describe('bookView', () => {
    it('should call modalService.show', () => {
      component.patient = { Info: { Name: 'Doe, John' } } as any;
      const reviewSaved = new EventEmitter();
      mockModalService.show.and.returnValue({ content: { reviewSaved }, hide: jasmine.createSpy('hide') } as any);
      component.bookView();
      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  // === openWithReview ===
  describe('openWithReview', () => {
    it('should open sidebar directly when review exists', () => {
      const group = buildPhysicianGroup({ InterQualReviewID: 'abc-123' });
      component.openWithReview(group);
      expect(mockSidebarCommentService.setInterQualSidebarStatus).toHaveBeenCalledWith(true);
      expect(mockCdRef.detectChanges).toHaveBeenCalled();
    });

    it('should launch new review when no review exists', () => {
      const group = buildPhysicianGroup();
      component.patient = { Info: { Name: 'Doe, John' } } as any;
      const reviewSaved = new EventEmitter();
      mockModalService.show.and.returnValue({ content: { reviewSaved }, hide: jasmine.createSpy('hide') } as any);
      component.openWithReview(group);
      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  // === onReviewSaved (private, tested through generateNewReview -> modal callback) ===
  describe('onReviewSaved flow', () => {
    it('should apply review result and emit reviewSaved on success', () => {
      const physGroup = buildPhysicianGroup();
      component.physicianGroup = physGroup;
      component.encounterOID = 100;
      component.patient = { Info: { Name: 'Doe, John', Sex: 'M', DOB: '1990-01-01', EncLevelID: '123' } } as any;

      const reviewSavedEmitter = new EventEmitter();
      const mockModalRef = { content: { reviewSaved: reviewSavedEmitter }, hide: jasmine.createSpy('hide') };
      mockModalService.show.and.returnValue(mockModalRef as any);

      const mockResponse: CERMEReviewDone = {
        ReviewID: 'review-001',
        CriteriaSubset: { OID: 1, Name: 'Subset' },
        CriteriaStatus: { OID: 2, Name: 'Met' },
        Results: 'Review results text',
        ReviewStatus: { OID: 3, Name: 'Completed' },
      } as any;
      mockInterQualService.saveInterQualQMReview.and.returnValue(of(mockResponse) as any);

      component.generateNewReview();

      // Simulate CERMe emitting a saved review
      reviewSavedEmitter.emit({ uuid: 'review-001', reviewXML: '<xml/>' });

      expect(mockInterQualService.saveInterQualQMReview).toHaveBeenCalledWith(100, {
        ReviewID: 'review-001',
        ReviewXML: '<xml/>',
      });
      expect(physGroup.get('InterQualReviewID').value).toBe('review-001');
      expect(physGroup.get('InterQualReviewResults').value).toBe('Review results text');
      expect(mockSidebarCommentService.notifyInterQualReviewSaved).toHaveBeenCalled();
      expect(component.isSaving).toBeFalse();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });

    it('should show error toast on failure', () => {
      component.physicianGroup = buildPhysicianGroup();
      component.encounterOID = 100;
      component.patient = { Info: { Name: 'Doe, John' } } as any;

      const reviewSavedEmitter = new EventEmitter();
      mockModalService.show.and.returnValue({
        content: { reviewSaved: reviewSavedEmitter },
        hide: jasmine.createSpy('hide'),
      } as any);
      mockInterQualService.saveInterQualQMReview.and.returnValue(throwError(() => new Error('fail')) as any);

      spyOn(console, 'error');
      component.generateNewReview();
      reviewSavedEmitter.emit({ uuid: 'review-001', reviewXML: '<xml/>' });

      expect(mockToastService.ErrorToast).toHaveBeenCalled();
      expect(component.isSaving).toBeFalse();
      expect(console.error).toHaveBeenCalled();
    });

    it('should not emit when CERMe emits null', () => {
      component.physicianGroup = buildPhysicianGroup();
      component.patient = { Info: { Name: 'Doe, John' } } as any;

      const reviewSavedEmitter = new EventEmitter();
      mockModalService.show.and.returnValue({
        content: { reviewSaved: reviewSavedEmitter },
        hide: jasmine.createSpy('hide'),
      } as any);

      component.generateNewReview();
      reviewSavedEmitter.emit(null);

      expect(mockInterQualService.saveInterQualQMReview).not.toHaveBeenCalled();
      expect(mockSidebarCommentService.notifyInterQualReviewSaved).not.toHaveBeenCalled();
    });
  });

  // === applyReviewResult - null guard ===
  describe('applyReviewResult edge cases', () => {
    it('should not throw when physicianGroup is null during apply', () => {
      component.physicianGroup = null;
      component.encounterOID = 100;
      component.patient = { Info: { Name: 'Doe, John' } } as any;

      const reviewSavedEmitter = new EventEmitter();
      mockModalService.show.and.returnValue({
        content: { reviewSaved: reviewSavedEmitter },
        hide: jasmine.createSpy('hide'),
      } as any);

      const mockResponse: CERMEReviewDone = { ReviewID: 'r1' } as any;
      mockInterQualService.saveInterQualQMReview.and.returnValue(of(mockResponse) as any);

      component.generateNewReview();
      // Set null before the callback fires
      component.physicianGroup = null;
      expect(() => reviewSavedEmitter.emit({ uuid: 'r1', reviewXML: '<xml/>' })).not.toThrow();
    });
  });

  // === ngOnDestroy ===
  describe('ngOnDestroy', () => {
    it('should not throw when no modalRef exists', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  // === buildPatientInfo edge cases ===
  describe('buildPatientInfo', () => {
    it('should handle null patient gracefully', () => {
      component.patient = null;
      const reviewSavedEmitter = new EventEmitter();
      mockModalService.show.and.returnValue({
        content: { reviewSaved: reviewSavedEmitter },
        hide: jasmine.createSpy('hide'),
      } as any);
      expect(() => component.generateNewReview()).not.toThrow();
    });

    it('should map Male sex correctly', () => {
      component.patient = { Info: { Name: 'Doe, John', Sex: 'M', DOB: '1990-01-01', EncLevelID: '123' } } as any;
      const reviewSavedEmitter = new EventEmitter();
      mockModalService.show.and.returnValue({
        content: { reviewSaved: reviewSavedEmitter },
        hide: jasmine.createSpy('hide'),
      } as any);
      component.generateNewReview();
      const callArgs = mockModalService.show.calls.mostRecent().args[1] as any;
      expect(callArgs.initialState.patientInfo.Gender).toBe('MALE');
    });

    it('should map Female sex correctly', () => {
      component.patient = { Info: { Name: 'Doe, Jane', Sex: 'F', DOB: '1990-01-01', EncLevelID: '123' } } as any;
      const reviewSavedEmitter = new EventEmitter();
      mockModalService.show.and.returnValue({
        content: { reviewSaved: reviewSavedEmitter },
        hide: jasmine.createSpy('hide'),
      } as any);
      component.generateNewReview();
      const callArgs = mockModalService.show.calls.mostRecent().args[1] as any;
      expect(callArgs.initialState.patientInfo.Gender).toBe('FEMALE');
    });

    it('should map unknown sex to OTHER', () => {
      component.patient = { Info: { Name: 'Doe, Pat', Sex: 'U', DOB: '1990-01-01', EncLevelID: '123' } } as any;
      const reviewSavedEmitter = new EventEmitter();
      mockModalService.show.and.returnValue({
        content: { reviewSaved: reviewSavedEmitter },
        hide: jasmine.createSpy('hide'),
      } as any);
      component.generateNewReview();
      const callArgs = mockModalService.show.calls.mostRecent().args[1] as any;
      expect(callArgs.initialState.patientInfo.Gender).toBe('OTHER');
    });
  });
});
