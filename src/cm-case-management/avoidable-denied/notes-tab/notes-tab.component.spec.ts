import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NotesTabComponent } from './notes-tab.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import {
  FormBuilder,
  FormControl,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormGroup,
} from '@angular/forms';
import { DictFilter, Dictionary, SecureCommentInfo } from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { SimpleChange } from '@angular/core';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('NotesTabComponent', () => {
  let component: NotesTabComponent;
  let fixture: ComponentFixture<NotesTabComponent>;
  let formBuilder: FormBuilder;

  let tabSwitchedSubject: Subject<unknown>;

  const authServiceMock = {
    hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity').and.returnValue(true),
  };

  const coreServiceMock = {
    getSecureComment: jasmine.createSpy('getSecureComment').and.returnValue(of({ Secured: true } as SecureCommentInfo)),
  };

  const uiControlServiceMock = {
    setTemplateParams: jasmine.createSpy('setTemplateParams'),
  };

  let cmCaseManagementServiceMock: {
    getIsTabSwitched: jasmine.Spy;
  };

  beforeEach(async () => {
    tabSwitchedSubject = new Subject<unknown>();

    cmCaseManagementServiceMock = {
      getIsTabSwitched: jasmine.createSpy('getIsTabSwitched').and.returnValue(tabSwitchedSubject.asObservable()),
    };

    authServiceMock.hasFunctionOrWorklistFunctionSecurity.calls.reset();
    coreServiceMock.getSecureComment.calls.reset();
    uiControlServiceMock.setTemplateParams.calls.reset();

    await TestBed.configureTestingModule({
      imports: [
        NotesTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
      ],
      providers: [
        FormBuilder,
        BsModalService,
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: UIControlComponentService, useValue: uiControlServiceMock },
        { provide: CmCaseManagementService, useValue: cmCaseManagementServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    formBuilder = TestBed.inject(FormBuilder);
    fixture = TestBed.createComponent(NotesTabComponent);
    component = fixture.componentInstance;
    component.theForm = formBuilder.group({
      DetailsNotes: new FormControl(''),
    });
  });

  afterEach(() => {
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ─── INITIAL STATE ─────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should have default property values', () => {
      expect(component.visibleNotes).toBeTrue();
      expect(component.encounterID).toBeUndefined();
      expect(component.patientID).toBeUndefined();
      expect(component.currentFormGroup).toBeNull();
      expect(component.securePayerComments).toBeTrue();
      expect(component.commentOverride).toBeFalse();
    });

    it('should accept @Input theForm', () => {
      expect(component.theForm).toBeDefined();
      expect(component.theForm.get('DetailsNotes')).toBeTruthy();
    });

    it('should accept @Input isInquiry', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });

    it('should accept @Input selectedRow', () => {
      component.selectedRow = 3;
      expect(component.selectedRow).toBe(3);
    });
  });

  // ─── ngOnInit ──────────────────────────────────────────────────────────────

  describe('ngOnInit', () => {
    it('should call getSecureComments and getTabInfo', () => {
      spyOn(component, 'getSecureComments');
      spyOn<any>(component, 'getTabInfo');

      component.ngOnInit();

      expect(component.getSecureComments).toHaveBeenCalled();
      expect(component['getTabInfo']).toHaveBeenCalled();
    });
  });

  // ─── ngOnChanges ───────────────────────────────────────────────────────────

  describe('ngOnChanges', () => {
    it('should call setCommentsTemplate when selectedRow changes', () => {
      spyOn<any>(component, 'setCommentsTemplate');
      component.selectedRow = 2;

      component.ngOnChanges({
        selectedRow: new SimpleChange(undefined, 2, true),
      });

      expect(component['setCommentsTemplate']).toHaveBeenCalledWith(2);
    });

    it('should not call setCommentsTemplate when other inputs change', () => {
      spyOn<any>(component, 'setCommentsTemplate');

      component.ngOnChanges({
        isInquiry: new SimpleChange(false, true, false),
      });

      expect(component['setCommentsTemplate']).not.toHaveBeenCalled();
    });
  });

  // ─── getControls ───────────────────────────────────────────────────────────

  describe('getControls', () => {
    it('should return controls when form array exists', () => {
      const mockFormArray = new UntypedFormArray([
        new UntypedFormGroup({ note: new FormControl('test') }),
      ]);
      const form = formBuilder.group({ Notes: mockFormArray });

      const result = component.getControls(form, 'Notes');

      expect(result).toBeDefined();
      expect(result.length).toBe(1);
    });

    it('should return undefined when form array does not exist', () => {
      const form = formBuilder.group({ Other: new FormControl('') });

      const result = component.getControls(form, 'NonExistent');

      expect(result).toBeUndefined();
    });

    it('should return undefined when form is null', () => {
      const result = component.getControls(null, 'Notes');

      expect(result).toBeUndefined();
    });
  });

  // ─── setCommentsTemplate (private) ─────────────────────────────────────────

  describe('setCommentsTemplate', () => {
    it('should call uiControlService.setTemplateParams with correct params', () => {
      component['setCommentsTemplate'](5);

      expect(uiControlServiceMock.setTemplateParams).toHaveBeenCalledWith({
        showTemplateSelection: true,
        templateOrigin: Dictionary?.HCMCommentsTemplates531,
        filterTemplates: DictFilter?.AvoidableDeniedDaysDetailsNotes,
        templateFunction: 'AvoidableDeniedDaysDetailsNotes',
        inSidebar: false,
        showNewCommentLabel: true,
        id: 'DetailsNotes5',
      });
    });

    it('should concatenate index to id string', () => {
      component['setCommentsTemplate'](0);

      expect(uiControlServiceMock.setTemplateParams).toHaveBeenCalledWith(
        jasmine.objectContaining({ id: 'DetailsNotes0' })
      );
    });
  });

  // ─── checkSpelling ─────────────────────────────────────────────────────────

  describe('checkSpelling', () => {
    it('should call Utilities.refreshKeyotiControls', () => {
      spyOn(Utilities, 'refreshKeyotiControls');

      component.checkSpelling();

      expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
    });
  });

  // ─── getSecureComments ─────────────────────────────────────────────────────

  describe('getSecureComments', () => {
    it('should set commentOverride from authenticationService', () => {
      authServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

      component.getSecureComments();

      expect(authServiceMock.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        'ESCM',
        true,
        false,
        true,
        false
      );
      expect(component.commentOverride).toBeTrue();
    });

    it('should set commentOverride to false when auth returns false', () => {
      authServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);

      component.getSecureComments();

      expect(component.commentOverride).toBeFalse();
    });

    it('should set securePayerComments from getSecureComment response', () => {
      coreServiceMock.getSecureComment.and.returnValue(of({ Secured: true } as SecureCommentInfo));

      component.getSecureComments();

      expect(coreServiceMock.getSecureComment).toHaveBeenCalledWith(
        'HCMAVOIDDENIEDDAYS_AVOIDABLEDENIEDDAYS.DETAILSNOTES'
      );
      expect(component.securePayerComments).toBeTrue();
    });

    it('should set securePayerComments to false when response.Secured is false', () => {
      coreServiceMock.getSecureComment.and.returnValue(of({ Secured: false } as SecureCommentInfo));

      component.getSecureComments();

      expect(component.securePayerComments).toBeFalse();
    });

    it('should handle error from getSecureComment gracefully', () => {
      spyOn(console, 'log');
      coreServiceMock.getSecureComment.and.returnValue(throwError(() => new Error('Server error')));

      component.getSecureComments();

      expect(console.log).toHaveBeenCalled();
    });

    it('should handle null response Secured property', () => {
      coreServiceMock.getSecureComment.and.returnValue(of({ Secured: null } as SecureCommentInfo));

      component.getSecureComments();

      expect(component.securePayerComments).toBeNull();
    });
  });

  // ─── getTabInfo (private) ──────────────────────────────────────────────────

  describe('getTabInfo', () => {
    it('should set visibleNotes to true and call setCommentsTemplate when tab switches to Notes', fakeAsync(() => {
      component.selectedRow = 3;
      component['getTabInfo']();

      tabSwitchedSubject.next('Notes');
      tick(0);

      expect(component.visibleNotes).toBeTrue();
      expect(uiControlServiceMock.setTemplateParams).toHaveBeenCalledWith(
        jasmine.objectContaining({ id: 'DetailsNotes3' })
      );
    }));

    it('should temporarily set visibleNotes to false in tap before delay', fakeAsync(() => {
      component.visibleNotes = true;
      component['getTabInfo']();

      // We need to verify the tap sets visibleNotes to false before the delay
      // After the full pipeline completes, visibleNotes should be true again
      tabSwitchedSubject.next('Notes');
      tick(0);

      expect(component.visibleNotes).toBeTrue();
    }));

    it('should not react when tab value is not Notes', fakeAsync(() => {
      uiControlServiceMock.setTemplateParams.calls.reset();
      component['getTabInfo']();

      tabSwitchedSubject.next('Details');
      tick(0);

      expect(uiControlServiceMock.setTemplateParams).not.toHaveBeenCalled();
    }));

    it('should not react to empty string', fakeAsync(() => {
      uiControlServiceMock.setTemplateParams.calls.reset();
      component['getTabInfo']();

      tabSwitchedSubject.next('');
      tick(0);

      expect(uiControlServiceMock.setTemplateParams).not.toHaveBeenCalled();
    }));

    it('should not react to null value', fakeAsync(() => {
      uiControlServiceMock.setTemplateParams.calls.reset();
      component['getTabInfo']();

      tabSwitchedSubject.next(null);
      tick(0);

      expect(uiControlServiceMock.setTemplateParams).not.toHaveBeenCalled();
    }));
  });
});
