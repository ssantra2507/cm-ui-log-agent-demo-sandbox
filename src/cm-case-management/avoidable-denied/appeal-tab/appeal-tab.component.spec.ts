import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import {
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormGroup,
} from '@angular/forms';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';

import { AppealTabComponent } from './appeal-tab.component';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictFilter, Dictionary, SecureCommentInfo } from 'projects/cm-midas-api';

describe('AppealTabComponent', () => {
  let component: AppealTabComponent;
  let fixture: ComponentFixture<AppealTabComponent>;

  let tabSwitchedSubject: Subject<unknown>;
  let inlineErrorSubject: BehaviorSubject<boolean>;

  let authenticationServiceMock: any;
  let coreServiceMock: any;
  let uiControlServiceMock: any;
  let cmCaseManagementServiceMock: any;
  let commonPropertiesMock: any;

  function createAppealFormArray(): FormArray {
    return new FormArray([
      new FormGroup({
        AppealStatus: new FormControl(''),
        AppealCommentsRef: new FormControl(''),
        AppealStatusComments: new FormControl(''),
        DateOfAppeal: new FormControl(''),
        AppealEnteredBy: new FormControl(''),
      }),
    ]);
  }

  function createCommentsMock(newCommentValue: string, oldCommentText: string): any {
    return {
      commentForm: new FormGroup({
        NewComment: new FormControl(newCommentValue),
        OldComment: new UntypedFormArray([
          new UntypedFormGroup({
            Header: new FormControl(''),
            OriginalHeader: new FormControl(''),
            CommentText: new FormControl(oldCommentText),
            OriginalText: new FormControl(''),
            IsEditMode: new FormControl(false),
          }),
        ]),
      }),
    };
  }

  beforeEach(async () => {
    tabSwitchedSubject = new Subject<unknown>();
    inlineErrorSubject = new BehaviorSubject<boolean>(false);

    authenticationServiceMock = {
      hasFunctionOrWorklistFunctionSecurity: jasmine
        .createSpy('hasFunctionOrWorklistFunctionSecurity')
        .and.returnValue(true),
    };

    coreServiceMock = {
      getSecureComment: jasmine
        .createSpy('getSecureComment')
        .and.returnValue(of({ Secured: true } as SecureCommentInfo)),
    };

    uiControlServiceMock = {
      setTemplateParams: jasmine.createSpy('setTemplateParams'),
    };

    cmCaseManagementServiceMock = {
      customGridState: { Appeals: null },
      getIsTabSwitched: jasmine
        .createSpy('getIsTabSwitched')
        .and.returnValue(tabSwitchedSubject.asObservable()),
    };

    commonPropertiesMock = {
      inlineError: inlineErrorSubject,
    };

    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
      providers: [
        { provide: AuthenticationService, useValue: authenticationServiceMock },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: UIControlComponentService, useValue: uiControlServiceMock },
        { provide: CmCaseManagementService, useValue: cmCaseManagementServiceMock },
        { provide: CommonPropertiesService, useValue: commonPropertiesMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(AppealTabComponent, {
        set: {
          imports: [ReactiveFormsModule],
          schemas: [NO_ERRORS_SCHEMA],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(AppealTabComponent);
    component = fixture.componentInstance;

    component.theForm = new FormGroup({
      DateAppealDue: new FormControl(''),
      TypeOfDaysRecovered: new FormControl(''),
      DaysRecovered: new FormControl(''),
      DollarsRecovered: new FormControl(''),
      DateAppealClosed: new FormControl(''),
    });

    component.theAppealForm = createAppealFormArray() as unknown as FormGroup;
    component.currentIndex = 0;
  });

  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should set isTabSelected to false by default', () => {
      expect(component.isTabSelected).toBeFalse();
    });

    it('should set spellCheckerInit to false', () => {
      expect(component.spellCheckerInit).toBeFalse();
    });

    it('should set securePayerComments to true', () => {
      expect(component.securePayerComments).toBeTrue();
    });

    it('should set commentOverride to false', () => {
      expect(component.commentOverride).toBeFalse();
    });

    it('should set currentIndex to -1 before override', () => {
      const freshFixture = TestBed.createComponent(AppealTabComponent);
      expect(freshFixture.componentInstance.currentIndex).toBe(-1);
      freshFixture.destroy();
    });

    it('should set visibleAppeal to true', () => {
      expect(component.visibleAppeal).toBeTrue();
    });

    it('should set currentFormGroup to null', () => {
      expect(component.currentFormGroup).toBeNull();
    });

    it('should initialize expandedRowIndex as empty object', () => {
      const freshFixture = TestBed.createComponent(AppealTabComponent);
      expect(freshFixture.componentInstance.expandedRowIndex).toEqual({});
      freshFixture.destroy();
    });

    it('should initialize tableData with 4 entries', () => {
      expect(component.tableData.length).toBe(4);
    });

    it('should set tableData headers correctly', () => {
      expect(component.tableData[0].tableHeader.headerName).toBe('Date');
      expect(component.tableData[1].tableHeader.headerName).toBe('Status');
      expect(component.tableData[2].tableHeader.headerName).toBe('Entered by');
      expect(component.tableData[3].tableHeader.headerName).toBe('Comments');
    });

    it('should set tableData formControls correctly', () => {
      expect(component.tableData[0].formControl).toBe('DateOfAppeal');
      expect(component.tableData[1].formControl).toBe('AppealStatus');
      expect(component.tableData[2].formControl).toBe('AppealEnteredBy');
      expect(component.tableData[3].formControl).toBe('AppealCommentsRef');
    });

    it('should set Date column as sortable', () => {
      expect(component.tableData[0].tableHeader.isSortEnabled).toBeTrue();
    });

    it('should set Status column as sortable', () => {
      expect(component.tableData[1].tableHeader.isSortEnabled).toBeTrue();
    });

    it('should set tableParam id to Appeals', () => {
      expect(component.tableParam.id).toBe('Appeals');
    });

    it('should set tableParam emptyGridMessage', () => {
      expect(component.tableParam.emptyGridMessage).toBe('No data has been added.');
    });

    it('should set tableParam addText and editText', () => {
      expect(component.tableParam.addText).toBe('Add appeal');
      expect(component.tableParam.editText).toBe('Edit appeal');
    });

    it('should set tableParam deleteText and deleteTitle', () => {
      expect(component.tableParam.deleteText).toBe('appeal');
      expect(component.tableParam.deleteTitle).toBe('appeal?');
    });

    it('should set isTabDevice as a boolean', () => {
      expect(typeof component.isTabDevice).toBe('boolean');
    });

    it('should set Status headerCssClass to col-3 on non-iOS device', () => {
      if (!component.isTabDevice) {
        expect(component.tableData[1].tableHeader.headerCssClass).toBe('col-3');
      }
    });

    it('should accept theForm input', () => {
      const form = new FormGroup({ test: new FormControl('') });
      component.theForm = form;
      expect(component.theForm).toBe(form);
    });

    it('should accept theAppealForm input', () => {
      const form = new FormGroup({ test: new FormControl('') });
      component.theAppealForm = form;
      expect(component.theAppealForm).toBe(form);
    });

    it('should accept isInquiry input', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });

    it('should accept isNotEmptyForm input', () => {
      component.isNotEmptyForm = true;
      expect(component.isNotEmptyForm).toBeTrue();
    });

    it('should accept isTabSelected input with default false', () => {
      const freshFixture = TestBed.createComponent(AppealTabComponent);
      expect(freshFixture.componentInstance.isTabSelected).toBeFalse();
      freshFixture.destroy();
    });
  });

  describe('ngOnInit', () => {
    it('should call getSecureComments', () => {
      spyOn(component, 'getSecureComments');
      component.ngOnInit();
      expect(component.getSecureComments).toHaveBeenCalled();
    });
  });

  // AB#1804621 - inlineError is a root BehaviorSubject; release the subscription on destroy.
  describe('ngOnDestroy (AB#1804621)', () => {
    it('should release the inlineError subscription and ignore later emissions', () => {
      component.isTabSelected = true;
      component.currentIndex = 0;
      const formArray = createAppealFormArray();
      component.theAppealForm = formArray as unknown as FormGroup;
      component.ngAfterViewInit();
      const before = inlineErrorSubject.observers.length;

      component.ngOnDestroy();
      inlineErrorSubject.next(true);

      expect(inlineErrorSubject.observers.length).toBe(before - 1);
      expect(formArray.at(0).get('AppealStatusComments').errors).toBeNull();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should set errors when inlineError emits true and form is VALID', () => {
      component.isTabSelected = true;
      component.currentIndex = 0;
      const formArray = createAppealFormArray();
      component.theAppealForm = formArray as unknown as FormGroup;

      component.ngAfterViewInit();
      inlineErrorSubject.next(true);

      const control = formArray.at(0).get('AppealStatusComments');
      expect(control.errors).toEqual({ incorrect: true });
    });

    it('should clear errors when inlineError emits false and form is INVALID', () => {
      component.isTabSelected = true;
      component.currentIndex = 0;
      const formArray = createAppealFormArray();
      formArray.at(0).get('AppealStatusComments').setErrors({ incorrect: true });
      component.theAppealForm = formArray as unknown as FormGroup;

      component.ngAfterViewInit();

      const control = formArray.at(0).get('AppealStatusComments');
      expect(control.errors).toBeNull();
    });

    it('should not process inlineError when isTabSelected is false', () => {
      component.isTabSelected = false;
      component.currentIndex = 0;
      const formArray = createAppealFormArray();
      component.theAppealForm = formArray as unknown as FormGroup;

      component.ngAfterViewInit();
      inlineErrorSubject.next(true);

      const control = formArray.at(0).get('AppealStatusComments');
      expect(control.errors).toBeNull();
    });

    it('should not set errors when data is true but form is already INVALID', () => {
      component.isTabSelected = true;
      component.currentIndex = 0;
      const formArray = createAppealFormArray();
      component.theAppealForm = formArray as unknown as FormGroup;

      component.ngAfterViewInit();
      // Make form INVALID after subscription
      formArray.at(0).get('AppealStatusComments').setErrors({ existing: true });
      inlineErrorSubject.next(true);

      const control = formArray.at(0).get('AppealStatusComments');
      expect(control.errors).toEqual({ existing: true });
    });

    it('should not clear errors when data is false but form is VALID', () => {
      component.isTabSelected = true;
      component.currentIndex = 0;
      const formArray = createAppealFormArray();
      component.theAppealForm = formArray as unknown as FormGroup;

      component.ngAfterViewInit();
      inlineErrorSubject.next(false);

      const control = formArray.at(0).get('AppealStatusComments');
      expect(control.errors).toBeNull();
    });

    it('should call getTabInfo on init', fakeAsync(() => {
      spyOn(component, 'setCommentsTemplate');
      component.ngAfterViewInit();

      tabSwitchedSubject.next('Appeal');
      tick(0);

      expect(component.visibleAppeal).toBeTrue();
    }));
  });

  describe('ngOnChanges', () => {
    it('should set expandedRowIndex from customGridState.Appeals', () => {
      const mockState = { ID: 1 };
      cmCaseManagementServiceMock.customGridState.Appeals = mockState;
      component.ngOnChanges();
      expect(component.expandedRowIndex).toEqual(mockState);
    });

    it('should handle undefined customGridState.Appeals', () => {
      cmCaseManagementServiceMock.customGridState.Appeals = undefined;
      component.ngOnChanges();
      expect(component.expandedRowIndex).toBeUndefined();
    });

    it('should handle null customGridState.Appeals', () => {
      cmCaseManagementServiceMock.customGridState.Appeals = null;
      component.ngOnChanges();
      expect(component.expandedRowIndex).toBeNull();
    });
  });

  describe('setExpandedRowFromStore', () => {
    it('should set customGridState.Appeals to the selected object', () => {
      const selectedObject = { ID: 5 };
      component.setExpandedRowFromStore(selectedObject);
      expect(cmCaseManagementServiceMock.customGridState.Appeals).toEqual(selectedObject);
    });

    it('should call setCommentsTemplate with the ID from selectedObject', () => {
      spyOn(component, 'setCommentsTemplate');
      const selectedObject = { ID: 3 };
      component.setExpandedRowFromStore(selectedObject);
      expect(component.setCommentsTemplate).toHaveBeenCalledWith(3);
    });

    it('should call setCommentsTemplate with undefined when selectedObject is null', () => {
      spyOn(component, 'setCommentsTemplate');
      component.setExpandedRowFromStore(null);
      expect(component.setCommentsTemplate).toHaveBeenCalledWith(undefined);
    });

    it('should call setCommentsTemplate with undefined when selectedObject has no ID', () => {
      spyOn(component, 'setCommentsTemplate');
      component.setExpandedRowFromStore({});
      expect(component.setCommentsTemplate).toHaveBeenCalledWith(undefined);
    });
  });

  describe('setCommentsTemplate', () => {
    it('should call setTemplateParams with correct parameters', () => {
      component.setCommentsTemplate(2);
      expect(uiControlServiceMock.setTemplateParams).toHaveBeenCalledWith({
        showTemplateSelection: true,
        templateOrigin: Dictionary?.HCMCommentsTemplates531,
        filterTemplates: DictFilter?.AvoidableDeniedDaysAppealStatusComments,
        templateFunction: 'AvoidableDeniedDaysAppealStatusComments',
        inSidebar: false,
        showNewCommentLabel: true,
        id: 'AppealStatusComments2',
      });
    });

    it('should append index to id parameter', () => {
      component.setCommentsTemplate(10);
      const callArgs = uiControlServiceMock.setTemplateParams.calls.mostRecent().args[0];
      expect(callArgs.id).toBe('AppealStatusComments10');
    });

    it('should handle undefined index', () => {
      component.setCommentsTemplate(undefined);
      const callArgs = uiControlServiceMock.setTemplateParams.calls.mostRecent().args[0];
      expect(callArgs.id).toBe('AppealStatusCommentsundefined');
    });
  });

  describe('validationError', () => {
    it('should delegate to Utilities.validationError', () => {
      spyOn(Utilities, 'validationError').and.returnValue('Field is required');
      const control = new FormControl('');
      const result = component.validationError(control);
      expect(Utilities.validationError).toHaveBeenCalledWith(control);
      expect(result).toBe('Field is required');
    });

    it('should return false when no validation error', () => {
      spyOn(Utilities, 'validationError').and.returnValue(false);
      const control = new FormControl('valid');
      const result = component.validationError(control);
      expect(result).toBeFalse();
    });
  });

  describe('checkSpelling', () => {
    beforeEach(() => {
      spyOn(Utilities, 'refreshKeyotiControls');
      spyOn(Utilities, 'updateCommentValue').and.callFake((val) => val);
    });

    it('should call refreshKeyotiControls on first call and set spellCheckerInit to true', () => {
      component.spellCheckerInit = false;
      component['appealComments'] = createCommentsMock('test', '');
      const formArray = createAppealFormArray();
      component.theAppealForm = formArray as unknown as FormGroup;
      component.currentIndex = 0;

      component.checkSpelling();

      expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
      expect(component.spellCheckerInit).toBeTrue();
    });

    it('should not call refreshKeyotiControls when spellCheckerInit is already true', () => {
      component.spellCheckerInit = true;
      component['appealComments'] = createCommentsMock('test', '');
      const formArray = createAppealFormArray();
      component.theAppealForm = formArray as unknown as FormGroup;
      component.currentIndex = 0;

      component.checkSpelling();

      expect(Utilities.refreshKeyotiControls).not.toHaveBeenCalled();
    });

    it('should use oldComment when newComment is empty and oldComment has text not starting with splChar', () => {
      component.spellCheckerInit = true;
      component['appealComments'] = createCommentsMock('', 'Old comment text');
      const formArray = createAppealFormArray();
      component.theAppealForm = formArray as unknown as FormGroup;
      component.currentIndex = 0;

      component.checkSpelling();

      expect(Utilities.updateCommentValue).toHaveBeenCalledWith('Old comment text');
      expect(formArray.at(0).get('AppealCommentsRef').value).toBe('Old comment text');
    });

    it('should use oldComment when newComment is whitespace only and oldComment has text', () => {
      component.spellCheckerInit = true;
      component['appealComments'] = createCommentsMock('   ', 'Old comment');
      const formArray = createAppealFormArray();
      component.theAppealForm = formArray as unknown as FormGroup;
      component.currentIndex = 0;

      component.checkSpelling();

      expect(Utilities.updateCommentValue).toHaveBeenCalledWith('Old comment');
    });

    it('should use undefined oldComment when newComment and oldComment text are both empty', () => {
      component.spellCheckerInit = true;
      component['appealComments'] = createCommentsMock('', '');
      const formArray = createAppealFormArray();
      component.theAppealForm = formArray as unknown as FormGroup;
      component.currentIndex = 0;

      component.checkSpelling();

      expect(Utilities.updateCommentValue).toHaveBeenCalledWith(undefined);
    });

    it('should use newComment when newComment has content', () => {
      component.spellCheckerInit = true;
      component['appealComments'] = createCommentsMock('New comment', 'Old comment');
      const formArray = createAppealFormArray();
      component.theAppealForm = formArray as unknown as FormGroup;
      component.currentIndex = 0;

      component.checkSpelling();

      expect(Utilities.updateCommentValue).toHaveBeenCalledWith('New comment');
      expect(formArray.at(0).get('AppealCommentsRef').value).toBe('New comment');
    });

    it('should use newComment (else branch) when oldComment starts with special character', () => {
      component.spellCheckerInit = true;
      const splChar = String.fromCharCode(4);
      component['appealComments'] = createCommentsMock('', splChar + 'some text');
      const formArray = createAppealFormArray();
      component.theAppealForm = formArray as unknown as FormGroup;
      component.currentIndex = 0;

      component.checkSpelling();

      // oldComment starts with splChar so !startsWith is false → first condition false
      // oldComment has CommentText so !CommentText is false → second condition false
      // falls to else branch → uses newComment ('')
      expect(Utilities.updateCommentValue).toHaveBeenCalledWith('');
    });
  });

  describe('getSecureComments', () => {
    it('should call hasFunctionOrWorklistFunctionSecurity with correct params', () => {
      component.getSecureComments();
      expect(authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        'ESCM',
        true,
        false,
        true,
        false
      );
    });

    it('should set commentOverride to true when auth returns true', () => {
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      component.getSecureComments();
      expect(component.commentOverride).toBeTrue();
    });

    it('should set commentOverride to false when auth returns false', () => {
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      component.getSecureComments();
      expect(component.commentOverride).toBeFalse();
    });

    it('should call getSecureComment with correct key', () => {
      component.getSecureComments();
      expect(coreServiceMock.getSecureComment).toHaveBeenCalledWith(
        'HCMAVOIDDENIEDDAYS_AVOIDABLEDENIEDDAYS_APPEALS.APPEALSTATUSCOMMENTS'
      );
    });

    it('should set securePayerComments to true when response Secured is true', () => {
      coreServiceMock.getSecureComment.and.returnValue(of({ Secured: true } as SecureCommentInfo));
      component.getSecureComments();
      expect(component.securePayerComments).toBeTrue();
    });

    it('should set securePayerComments to false when response Secured is false', () => {
      coreServiceMock.getSecureComment.and.returnValue(of({ Secured: false } as SecureCommentInfo));
      component.getSecureComments();
      expect(component.securePayerComments).toBeFalse();
    });

    it('should log error when getSecureComment fails', () => {
      spyOn(console, 'log');
      const error = new Error('Network error');
      coreServiceMock.getSecureComment.and.returnValue(throwError(() => error));
      component.getSecureComments();
      expect(console.log).toHaveBeenCalledWith(error);
    });
  });

  describe('getSelectedRowIndex', () => {
    it('should set currentIndex to the given event value', () => {
      component.getSelectedRowIndex(5);
      expect(component.currentIndex).toBe(5);
    });

    it('should set currentIndex to 0', () => {
      component.getSelectedRowIndex(0);
      expect(component.currentIndex).toBe(0);
    });

    it('should overwrite previous currentIndex', () => {
      component.getSelectedRowIndex(3);
      component.getSelectedRowIndex(7);
      expect(component.currentIndex).toBe(7);
    });
  });

  describe('getTabInfo (private)', () => {
    it('should set visibleAppeal to true and call setCommentsTemplate when tab is Appeal', fakeAsync(() => {
      spyOn(component, 'setCommentsTemplate');
      component.currentIndex = 2;
      component.ngAfterViewInit();

      tabSwitchedSubject.next('Appeal');
      tick(0);

      expect(component.visibleAppeal).toBeTrue();
      expect(component.setCommentsTemplate).toHaveBeenCalledWith(2);
    }));

    it('should not react to non-Appeal tab values', fakeAsync(() => {
      spyOn(component, 'setCommentsTemplate');
      component.ngAfterViewInit();

      tabSwitchedSubject.next('Other');
      tick(0);

      expect(component.setCommentsTemplate).not.toHaveBeenCalled();
    }));

    it('should temporarily set visibleAppeal to false then back to true', fakeAsync(() => {
      spyOn(component, 'setCommentsTemplate');
      component.ngAfterViewInit();

      expect(component.visibleAppeal).toBeTrue();

      tabSwitchedSubject.next('Appeal');
      // After tap but before delay(0) resolves
      expect(component.visibleAppeal).toBeFalse();

      tick(0);
      expect(component.visibleAppeal).toBeTrue();
    }));

    it('should not react to empty string tab value', fakeAsync(() => {
      spyOn(component, 'setCommentsTemplate');
      component.ngAfterViewInit();

      tabSwitchedSubject.next('');
      tick(0);

      expect(component.setCommentsTemplate).not.toHaveBeenCalled();
    }));

    it('should not react to null tab value', fakeAsync(() => {
      spyOn(component, 'setCommentsTemplate');
      component.ngAfterViewInit();

      tabSwitchedSubject.next(null);
      tick(0);

      expect(component.setCommentsTemplate).not.toHaveBeenCalled();
    }));
  });

  describe('constructor with iOS device', () => {
    it('should set Status headerCssClass to status-width on iOS device', () => {
      const originalUserAgent = navigator.userAgent;
      Object.defineProperty(navigator, 'userAgent', {
        get: () => 'Mozilla/5.0 (iPad; CPU OS 15_0 like Mac OS X)',
        configurable: true,
      });

      const iosFixture = TestBed.createComponent(AppealTabComponent);
      const iosComponent = iosFixture.componentInstance;

      expect(iosComponent.isTabDevice).toBeTrue();
      expect(iosComponent.tableData[1].tableHeader.headerCssClass).toBe('status-width');

      iosFixture.destroy();

      Object.defineProperty(navigator, 'userAgent', {
        get: () => originalUserAgent,
        configurable: true,
      });
    });
  });
});
