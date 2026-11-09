/* eslint-disable @typescript-eslint/no-explicit-any */
import { Location } from '@angular/common';
import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, fakeAsync, flush, flushMicrotasks, TestBed, tick } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, DefaultUrlSerializer, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, EMPTY, of, Subject, throwError } from 'rxjs';

import {
  DictFilter,
  DictTerm,
  Dictionary,
  IndicatorDefinitionService,
  MidasFunctions,
  SmarTrackDisplayWhere,
  SmarTrackMonitorType,
  SmarTrackRules,
  SmarTrackRuleType,
  SPCGoodDirection,
} from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { SMARTRACK_CONDITION_SOURCE } from 'src/cm-core/controls/smartrack-condition-builder/smartrack-condition-source';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { INDICATOR_REQUIRED_MSG } from 'src/cm-model/indicator-definition';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { SmarTrackDefinitionAccessLogService } from 'src/cm-services/smartrack/smartrack-definition-access-log.service';
import { SmarTrackActiveModalComponent } from 'src/cm-core/modal/smartrack-active-modal/smartrack-active-modal.component';
import { IndicatorDetailsModalComponent } from '../indicator-details-modal/indicator-details-modal.component';
import { IndicatorRateInfoModalComponent } from '../indicator-rate-info-modal/indicator-rate-info-modal.component';
import { IndicatorDefinitionEditorComponent } from './indicator-definition-editor.component';
import { IndicatorDefinitionEditorTestIds } from './indicator-definition-editor.testids';

interface PendingMessage {
  title: string;
  message: string;
  buttons: { text: string; value: string; buttonType: string }[];
  hide: Subject<void>;
}

describe('IndicatorDefinitionEditorComponent', () => {
  let component: IndicatorDefinitionEditorComponent;
  let fixture: ComponentFixture<IndicatorDefinitionEditorComponent>;

  let params: Record<string, string | null>;
  let fromStorage: boolean;
  let stored: any;
  let pending: PendingMessage[];
  let lockedPrompt: jasmine.Spy;

  let routerMock: any;
  let routeMock: any;
  let patientService: { clearPatient: jasmine.Spy };
  let openItemsService: any;
  let modalService: { show: jasmine.Spy; onHide: Subject<void> };
  let lockingService: { removeLock: jasmine.Spy };
  let accessLogService: any;
  let indicatorAccessLog: Record<string, jasmine.Spy>;
  let spinner: { show: jasmine.Spy; hide: jasmine.Spy };
  let helpService: { loadHelpDocument: jasmine.Spy };
  let toastService: { genericToast: jasmine.Spy; successToast: jasmine.Spy };
  let indicatorService: Record<string, jasmine.Spy>;
  let dictionaryService: { getAutoAssignCode: jasmine.Spy; cancelAutoAssignCode: jasmine.Spy };
  let locationMock: { go: jasmine.Spy };
  let authenticationService: any;
  let sidebarService: any;
  let sidebarAction$: Subject<any>;

  const c = (): any => component as any;
  const term = (OID: number, Name = `Term ${OID}`, Code = `C${OID}`): DictTerm => ({ OID, Name, Code });
  const condition = (name = 'Age'): any => ({ Variable: { OID: 9, Name: name }, LogicalOperator: 'And' });

  const create = (segment: string | null = 'new-Count-5', functionCode: string | null = 'STDF'): void => {
    params = { FunctionCode: functionCode, OID: segment };
    fixture = TestBed.createComponent(IndicatorDefinitionEditorComponent);
    component = fixture.componentInstance;
    spyOn(c(), 'getOrInitializePill').and.callFake(() => {
      component.footerItemIndex = 3;
      return fromStorage;
    });
    spyOn(c(), 'getStoredData').and.callFake(() => stored);
    spyOn(c(), 'updateMyFooter');
    spyOn(c(), 'cancelForm');
    spyOn(c(), 'purgeSelf');
    spyOn(c(), 'saveDataToSessionStorage');
    spyOn(c(), 'beforeSave');
    spyOn(c(), 'processInvalidSave');
    spyOn(c(), 'afterSuccessfulSave');
    lockedPrompt = spyOn(c(), 'showRecordLockedOnLoadMessage');
    spyOn(c(), 'showMessage').and.callFake((title: string, message: string, _icon: unknown, buttons: any[]) => {
      const hide = new Subject<void>();
      pending.push({ title, message, buttons, hide });
      return hide;
    });
  };

  const init = (segment: string | null = 'new-Count-5', functionCode: string | null = 'STDF'): void => {
    create(segment, functionCode);
    component.ngOnInit();
  };

  /** A new indicator whose name was accepted, so the auto code 'IND-1' has been allocated. */
  const initNamed = (segment: string | null = 'new-Count-5', name = 'Falls'): void => {
    init(segment);
    h('Name').setValue(name);
    c().checkName(false).subscribe();
  };

  /** Answers the oldest open message box; `undefined` closes it with no ref content at all. */
  const answer = (value?: string): void => {
    const msg = pending.shift();
    c().saveWarningRef = value === undefined ? null : { content: { value }, hide: () => undefined };
    msg.hide.next();
  };

  const h = (name: string) => c().headerForm.get(name);
  const b = (name: string) => c().bodyForm.get(name);

  /** A new indicator of `type` with a confirmed header. */
  const confirmNew = (type: string = 'Count', name = 'Falls'): void => {
    init(`new-${type}-5`);
    h('Name').setValue(name);
    c().onConfirmHeader();
  };

  /** A confirmed Count indicator whose body is valid. */
  const validCount = (): void => {
    confirmNew('Count');
    c().onMonitorChange(SmarTrackMonitorType.MonitorRegistrants);
    c().onConditionsChange([condition()]);
    b('ReferenceDateVar').setValue(term(30));
  };

  const modalRef = (content: any) => {
    const ref = { content, onHidden: new Subject<void>(), onHide: new Subject<void>() };
    modalService.show.and.returnValue(ref);
    return ref;
  };

  beforeEach(async () => {
    fromStorage = false;
    stored = null;
    pending = [];
    sidebarAction$ = new Subject();

    routerMock = {
      url: '/reporting/indicator-definition/STDF/new-Count-5?x=1#y',
      events: new Subject(),
      routeReuseStrategy: {},
      navigate: jasmine.createSpy('navigate').and.returnValue(Promise.resolve(true)),
      parseUrl: (url: string) => new DefaultUrlSerializer().parse(url),
      serializeUrl: (tree: any) => new DefaultUrlSerializer().serialize(tree),
    };
    routeMock = {
      snapshot: { paramMap: { get: (key: string) => params[key] ?? null } },
    };
    patientService = { clearPatient: jasmine.createSpy('clearPatient') };
    openItemsService = {
      pillCloseEvent: new Subject<any>(),
      setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
      getItemProp: () => false,
      cameFromWorklist: () => false,
      loadAction: '',
    };
    modalService = { show: jasmine.createSpy('show'), onHide: new Subject<void>() };
    lockingService = { removeLock: jasmine.createSpy('removeLock') };
    accessLogService = {
      setAccessLogAction: jasmine.createSpy('setAccessLogAction').and.returnValue({}),
      addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of(1)),
    };
    indicatorAccessLog = {
      open: jasmine
        .createSpy('open')
        .and.callFake((functionCode: MidasFunctions) => ({ functionCode, id: 1, closed: false, dataSaved: false })),
      restore: jasmine.createSpy('restore').and.returnValue(null),
      close: jasmine.createSpy('close'),
      attach: jasmine.createSpy('attach'),
      detach: jasmine.createSpy('detach'),
      handOff: jasmine.createSpy('handOff'),
      takeHandOff: jasmine.createSpy('takeHandOff').and.returnValue(null),
    };
    spinner ={ show: jasmine.createSpy('show'), hide: jasmine.createSpy('hide') };
    helpService = { loadHelpDocument: jasmine.createSpy('loadHelpDocument') };
    toastService = { genericToast: jasmine.createSpy('genericToast'), successToast: jasmine.createSpy('successToast') };
    indicatorService = {
      indicatorDefnGet: jasmine.createSpy('indicatorDefnGet').and.returnValue(of(null)),
      indicatorDefnNameCheck: jasmine.createSpy('indicatorDefnNameCheck').and.returnValue(of('')),
      indicatorDefnCodeCheck: jasmine.createSpy('indicatorDefnCodeCheck').and.returnValue(of('')),
      indicatorDefnTitleCheck: jasmine.createSpy('indicatorDefnTitleCheck').and.returnValue(of(false)),
      indicatorDefnReferenceDate: jasmine.createSpy('indicatorDefnReferenceDate').and.returnValue(of(null)),
      indicatorDefnCopy: jasmine.createSpy('indicatorDefnCopy').and.returnValue(of(null)),
      indicatorDefnSet: jasmine.createSpy('indicatorDefnSet').and.returnValue(of({ OID: 42 })),
      indicatorDefnProcessNow: jasmine.createSpy('indicatorDefnProcessNow').and.returnValue(of(null)),
      indicatorDefnDelete: jasmine.createSpy('indicatorDefnDelete').and.returnValue(of({ OID: 42 })),
      indicatorDefnConditionNew: jasmine.createSpy('indicatorDefnConditionNew').and.returnValue(of({})),
      indicatorDefnValidate: jasmine.createSpy('indicatorDefnValidate').and.returnValue(of('')),
    };
    dictionaryService = {
      getAutoAssignCode: jasmine.createSpy('getAutoAssignCode').and.returnValue(of('IND-1')),
      cancelAutoAssignCode: jasmine.createSpy('cancelAutoAssignCode').and.returnValue(of(null)),
    };
    locationMock = { go: jasmine.createSpy('go') };
    authenticationService = {
      isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true),
      getSideBarState: jasmine.createSpy('getSideBarState').and.returnValue(false),
      setSideBarState: jasmine.createSpy('setSideBarState'),
      getUser: () => ({ OID: 1 }),
    };
    sidebarService = {
      smartrackDefinitionAction$: sidebarAction$.asObservable(),
      setSmarTrackDefinitionDetails: jasmine.createSpy('setSmarTrackDefinitionDetails'),
      setSmarTrackDefinitionSidebarStatus: jasmine.createSpy('setSmarTrackDefinitionSidebarStatus'),
      setSmarTrackDefinitionCloseBlocked: jasmine.createSpy('setSmarTrackDefinitionCloseBlocked'),
    };

    await TestBed.configureTestingModule({
      teardown: { destroyAfterEach: true },
      imports: [IndicatorDefinitionEditorComponent],
      providers: [
        UntypedFormBuilder,
        CMValidators,
        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: routeMock },
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: PatientService, useValue: patientService },
        { provide: OpenitemsService, useValue: openItemsService },
        { provide: BsModalService, useValue: modalService },
        { provide: ToastrService, useValue: {} },
        { provide: LockingService, useValue: lockingService },
        {
          provide: CoreService,
          useValue: { listOfDocument: signal(false), countOfDocument: signal(0), getFunctionDefn: () => of({}) },
        },
        { provide: AccessLogService, useValue: accessLogService },
        { provide: SmarTrackDefinitionAccessLogService, useValue: indicatorAccessLog },
        { provide: FieldRulesService, useValue: { showRules$: new BehaviorSubject(false) } },
        { provide: LoaderService, useValue: { isLoading: new BehaviorSubject(false) } },
        { provide: RulesService, useValue: { getInterQualValue: () => EMPTY } },
        { provide: NgxSpinnerService, useValue: spinner },
        { provide: HelpService, useValue: helpService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: IndicatorDefinitionService, useValue: indicatorService },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: Location, useValue: locationMock },
        { provide: DocumentService, useValue: { countOfList: () => undefined } },
        { provide: SidebarCommentsService, useValue: sidebarService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(IndicatorDefinitionEditorComponent, {
        set: { imports: [], schemas: [NO_ERRORS_SCHEMA], template: '' },
      })
      .compileComponents();
  });

  afterEach(() => {
    Object.keys(sessionStorage)
      .filter((key) => key.startsWith('IndicatorDefinition'))
      .forEach((key) => sessionStorage.removeItem(key));
  });

  it('should create with an empty form from the base constructor', () => {
    create();
    expect(component).toBeTruthy();
    expect(Object.keys(component.theForm.controls)).toEqual([]);
    expect(component['formName']).toBe('Indicator Definition');
  });

  it('should expose the test ids constant', () => {
    create();
    expect(component.testIds).toEqual(IndicatorDefinitionEditorTestIds);
  });

  describe('SMARTRACK_CONDITION_SOURCE provider', () => {
    it('routes the builder server calls through the indicator service', () => {
      create();
      const source = fixture.debugElement.injector.get(SMARTRACK_CONDITION_SOURCE);
      source.conditionNew(7);
      source.validateValue(7, 'abc');
      expect(indicatorService.indicatorDefnConditionNew).toHaveBeenCalledWith(7);
      expect(indicatorService.indicatorDefnValidate).toHaveBeenCalledWith(7, 'abc');
    });
  });

  describe('form construction', () => {
    beforeEach(() => init());

    it('builds the Header and Body groups and keeps the body disabled', () => {
      expect(c().headerForm instanceof UntypedFormGroup).toBeTrue();
      expect(c().bodyForm.disabled).toBeTrue();
      expect(c().numeratorRows instanceof UntypedFormArray).toBeTrue();
      expect(c().denominatorRows instanceof UntypedFormArray).toBeTrue();
    });

    it('flags a duplicate Name only while the name matches the flagged one', () => {
      c().duplicateName = 'Falls';
      h('Name').setValue(' Falls ');
      expect(h('Name').errors).toEqual({ customPattern: 'A term already exists with this name.' });
      h('Name').setValue('Other');
      expect(h('Name').valid).toBeTrue();
      h('Name').setValue(null);
      expect(h('Name').hasError('customPattern')).toBeFalse();
    });

    it('applies the reserved-code pattern and the server code error', () => {
      h('Code').setValue('AB:123');
      expect(h('Code').getError('customPattern')).toContain('reserved for system rules');
      c().codeServerError = 'taken';
      h('Code').setValue('OK1');
      expect(h('Code').getError('customPattern')).toBe('taken');
      c().codeServerError = '';
      h('Code').setValue(null);
      expect(h('Code').hasError('required')).toBeTrue();
    });

    it('applies the server title error', () => {
      c().titleServerError = 'dup';
      h('Title').updateValueAndValidity();
      expect(h('Title').getError('customPattern')).toBe('dup');
      c().titleServerError = '';
      h('Title').updateValueAndValidity();
      expect(h('Title').valid).toBeTrue();
    });

    it('validates Factor as a positive number', () => {
      const factor = b('Factor');
      factor.enable();
      factor.setValue('');
      expect(factor.hasError('customPattern')).toBeFalse();
      factor.setValue(null);
      expect(factor.hasError('customPattern')).toBeFalse();
      factor.setValue('abc');
      expect(factor.getError('customPattern')).toBe('Per must be a positive number.');
      factor.setValue('0');
      expect(factor.hasError('customPattern')).toBeTrue();
      factor.setValue('2.5');
      expect(factor.valid).toBeTrue();
    });

    it('validates DecimalPlc and DisplaySymbol patterns', () => {
      b('DecimalPlc').enable();
      b('DecimalPlc').setValue('x');
      expect(b('DecimalPlc').getError('customPattern')).toContain('Decimal places');
      b('DecimalPlc').setValue(null);
      expect(b('DecimalPlc').valid).toBeTrue();
      b('DisplaySymbol').enable();
      b('DisplaySymbol').setValue('1');
      expect(b('DisplaySymbol').getError('customPattern')).toContain('Display Symbol');
      b('DisplaySymbol').setValue('$');
      expect(b('DisplaySymbol').valid).toBeTrue();
    });

    it('requires a real term in dictionary controls', () => {
      b('SumVariable').enable();
      b('SumVariable').setValue({ OID: 0 });
      expect(b('SumVariable').hasError('required')).toBeTrue();
      b('SumVariable').setValue(null);
      expect(b('SumVariable').hasError('required')).toBeTrue();
      b('SumVariable').setValue(term(3));
      expect(b('SumVariable').valid).toBeTrue();
    });

    it('requires at least one numerator term', () => {
      const rows = c().numeratorRows as UntypedFormArray;
      rows.enable();
      rows.updateValueAndValidity();
      expect(rows.getError('customPattern')).toContain('Numerator');
      rows.push(c().newGridRow('+', term(4)));
      expect(rows.valid).toBeTrue();
    });

    it('validates conditions: none is allowed, builder errors block, valid', () => {
      const ctl = b('Conditions');
      ctl.enable();
      ctl.setValue(null);
      expect(ctl.valid).toBeTrue();
      ctl.setValue([]);
      expect(ctl.valid).toBeTrue();
      c().conditionsValid = false;
      ctl.setValue([condition()]);
      expect(ctl.getError('customPattern')).toBe('Correct the highlighted condition errors.');
      c().conditionsValid = true;
      ctl.setValue([condition()]);
      expect(ctl.valid).toBeTrue();
    });

    it('validates the grid row operator', () => {
      const row = c().newGridRow('', null);
      expect(row.get('op').value).toBe('+');
      row.get('op').setValue('*');
      expect(row.get('op').getError('customPattern')).toBe('Entry must be a "+" or "-" .');
      const defaults = c().newGridRow();
      expect(defaults.get('term').value).toBeNull();
    });
  });

  describe('getTabReferences', () => {
    it('maps every Header and Body control to the -1 tab', () => {
      init();
      const refs = c().getTabReferences();
      expect(refs.ByField.Name).toBe(-1);
      expect(refs.ByField.Conditions).toBe(-1);
      expect(c().tabsEnum).toEqual({ [-1]: 'Header' });
    });

    it('tolerates a form missing its groups', () => {
      init();
      component.theForm = new UntypedFormGroup({});
      expect(c().getTabReferences()).toEqual({ ByField: {} });
    });

    it('cleanUpForm does nothing', () => {
      init();
      const before = component.theForm.getRawValue();
      c().cleanUpForm();
      expect(component.theForm.getRawValue()).toEqual(before);
    });
  });

  describe('selfIgnoreList', () => {
    it('is empty for a new record', () => {
      init();
      expect(c().selfIgnoreList).toEqual([]);
    });

    it('holds the current indicator once saved', () => {
      init();
      c().oid = 12;
      expect(c().selfIgnoreList).toEqual([{ OID: 12, Name: '', Code: '' }]);
      h('Name').setValue('Falls');
      expect(c().selfIgnoreList).toEqual([{ OID: 12, Name: 'Falls', Code: '' }]);
    });
  });

  describe('ngOnInit', () => {
    it('disables route reuse, clears the patient and opens a new type without a code', () => {
      init('new-Sum-7');
      expect(routerMock.routeReuseStrategy.shouldReuseRoute()).toBeFalse();
      expect(patientService.clearPatient).toHaveBeenCalled();
      expect(component.functionCode).toBe(MidasFunctions.STDF);
      expect(c().ruleType()).toBe(SmarTrackRuleType.Sum);
      expect(c().nonce).toBe(7);
      expect(c().isNewRecord).toBeTrue();
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
      expect(h('Code').value).toBe('');
      expect(c().pendingAutoCode).toBe('');
      expect(indicatorAccessLog.open).toHaveBeenCalledOnceWith(MidasFunctions.STDF);
      expect(indicatorAccessLog.attach).toHaveBeenCalledWith(3, indicatorAccessLog.open.calls.mostRecent().returnValue);
    });

    it('defaults the function code to STDF when the route has none', () => {
      init('new-Count-1', null);
      expect(component.functionCode).toBe(MidasFunctions.STDF);
    });

    it('redirects Manual Entry to the landing', () => {
      init('new-ManualIndicator-3');
      expect(routerMock.navigate).toHaveBeenCalledWith(['reporting/indicator-definition/STDF']);
      expect(c().getOrInitializePill).not.toHaveBeenCalled();
      expect(c().fields().size).toBe(0);
      expect(c().copyFromParam()).toBe('');
      expect(c().settingsHasDisplay()).toBeFalse();
    });

    it('warns and leaves when there is neither a type nor an OID', () => {
      init(null);
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Indicator Definition',
        'Choose an indicator type from Create.',
        'warning'
      );
      expect(c().purgeSelf).toHaveBeenCalled();
      expect(routerMock.navigate).toHaveBeenCalled();
    });

    it('treats an unknown type and a zero nonce as no type', () => {
      init('new-Bogus-0');
      expect(c().nonce).toBe(0);
      expect(toastService.genericToast).toHaveBeenCalled();
    });

    it('treats a non-numeric segment as no OID', () => {
      init('abc');
      expect(c().oid).toBe(0);
      expect(toastService.genericToast).toHaveBeenCalled();
    });

    it('loads an existing record (no stash) with a locking Get', () => {
      init('42');
      expect(indicatorService.indicatorDefnGet).toHaveBeenCalledWith(42, false);
    });

    it('consumes a read-only stash and re-fetches without a lock', () => {
      sessionStorage.setItem('IndicatorDefinitionPreLoad|42', JSON.stringify({ lockId: 0, rule: null, readOnly: true }));
      init('42');
      expect(indicatorService.indicatorDefnGet).toHaveBeenCalledWith(42, true);
      expect(sessionStorage.getItem('IndicatorDefinitionPreLoad|42')).toBeNull();
    });

    it('applies a stashed locked record directly', () => {
      const rule = { OID: 42, TypeOfRule: SmarTrackRuleType.Sum, Name: 'Stashed', Code: 'S1', LockID: 9 };
      sessionStorage.setItem('IndicatorDefinitionPreLoad|42', JSON.stringify({ lockId: 9, rule, readOnly: false }));
      init('42');
      expect(indicatorService.indicatorDefnGet).not.toHaveBeenCalled();
      expect(c().savedName()).toBe('Stashed');
      expect(component.theData.LockID).toBe(9);
    });

    it('falls back to a Get when the stash has no rule', () => {
      sessionStorage.setItem('IndicatorDefinitionPreLoad|42', JSON.stringify({ lockId: 0, rule: null, readOnly: false }));
      init('42');
      expect(indicatorService.indicatorDefnGet).toHaveBeenCalledWith(42, false);
    });

    it('applies a copy source handed over by nonce and waits for a name before allocating a code', () => {
      sessionStorage.setItem(
        'IndicatorDefinitionCopy|5',
        JSON.stringify({
          source: { TypeOfRule: SmarTrackRuleType.Rate, Name: 'Src', IndicatorIdentifier: 'T' },
          from: { OID: 3, Name: 'Src', Code: 'S' },
        })
      );
      init('new-Count-5');
      expect(c().copied()).toBeTrue();
      expect(c().ruleType()).toBe(SmarTrackRuleType.Rate);
      expect(h('Title').value).toBe('');
      expect(b('CopyFrom').value?.OID).toBe(3);
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
    });

    describe('a copy source handed over by nonce', () => {
      const openCopy = (): void => {
        sessionStorage.setItem(
          'IndicatorDefinitionCopy|5',
          JSON.stringify({ source: { TypeOfRule: SmarTrackRuleType.Rate, Name: 'Src' }, from: { OID: 3, Name: 'Src' } })
        );
        create('new-Count-5');
        fixture.detectChanges();
        component.theForm.markAsDirty();
      };

      it('opens pristine until a name or title is entered', fakeAsync(() => {
        openCopy();
        tick();
        expect(c().copied()).toBeTrue();
        expect(c().ruleType()).toBe(SmarTrackRuleType.Rate);
        expect(component.theForm.pristine).toBeTrue();
        expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(3, false);
        flush();
      }));

      it('stays dirty when a name is typed before the reset', fakeAsync(() => {
        openCopy();
        h('Name').setValue('Typed');
        tick();
        expect(c().copied()).toBeTrue();
        expect(component.theForm.dirty).toBeTrue();
        flush();
      }));
    });

    it('resets the untouched new form to pristine on the next tick', fakeAsync(() => {
      create();
      fixture.detectChanges();
      component.theForm.markAsDirty();
      tick();
      expect(component.theForm.pristine).toBeTrue();
      expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(3, false);
      flush();
    }));

    it('keeps the form dirty once something was typed', fakeAsync(() => {
      create();
      fixture.detectChanges();
      component.theForm.markAsDirty();
      h('Name').setValue('Typed');
      tick();
      expect(component.theForm.dirty).toBeTrue();
      flush();
    }));

    it('keeps the form dirty once the header is confirmed', fakeAsync(() => {
      create();
      fixture.detectChanges();
      component.theForm.markAsDirty();
      c().headerConfirmed.set(true);
      tick();
      expect(component.theForm.dirty).toBeTrue();
      flush();
    }));

    it('skips the reset when the form is gone', fakeAsync(() => {
      create();
      fixture.detectChanges();
      const form = component.theForm;
      component.theForm = null;
      tick();
      component.theForm = form;
      expect(openItemsService.setItemIsDirty).not.toHaveBeenCalledWith(3, false);
      flush();
    }));

    it('refreshes the sidebar on form value changes and routes sidebar actions', () => {
      confirmNew();
      c().openSettings();
      sidebarService.setSmarTrackDefinitionDetails.calls.reset();
      h('Title').setValue('x');
      expect(sidebarService.setSmarTrackDefinitionDetails).toHaveBeenCalled();
      sidebarAction$.next({ type: 'close' });
      expect(c().settingsOpen()).toBeFalse();
    });

    it('cancels through the pill X only for this pill', () => {
      init();
      openItemsService.pillCloseEvent.next({ id: 99 });
      openItemsService.pillCloseEvent.next(null);
      expect(c().cancelForm).not.toHaveBeenCalled();
      openItemsService.pillCloseEvent.next({ id: 3, closeDirtyForm: true });
      expect(c().cancelForm).toHaveBeenCalledWith(component.theForm, component.theData, jasmine.anything(), true);
    });

    it('uses the OID for the pill key of a saved record', () => {
      init('42');
      expect(c().updateMyFooter).toHaveBeenCalledWith(
        jasmine.objectContaining({ componentKey: `${MidasFunctions.STDF}|42` })
      );
    });

    describe('pill restore', () => {
      beforeEach(() => {
        fromStorage = true;
      });

      it('continues as a fresh open when nothing was stored', () => {
        stored = null;
        create('new-Count-5');
        const resetPristine = spyOn(c(), 'resetPristine');
        component.ngOnInit();
        expect(indicatorAccessLog.restore).not.toHaveBeenCalled();
        expect(indicatorAccessLog.open).toHaveBeenCalledOnceWith(MidasFunctions.STDF);
        expect(resetPristine).toHaveBeenCalled();
        expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
      });

      it('does not allocate a code for a restored new pill whose name is still blank', () => {
        stored = {
          ruleType: SmarTrackRuleType.Count,
          formValue: { Header: { Name: '  ', Code: '', Title: '' }, Body: {} },
        };
        init('new-Count-5');
        expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
        expect(h('Code').value).toBe('');
      });

      it('restores a pill and re-allocates a missing code', () => {
        stored = {
          accessLogID: 5,
          isDirty: true,
          ruleType: SmarTrackRuleType.Count,
          formValue: { Header: { Name: 'N', Code: '', Title: '' }, Body: {} },
        };
        init('new-Count-5');
        expect(component.AccessLogID).toBe(5);
        expect(indicatorAccessLog.restore).toHaveBeenCalledOnceWith(3, MidasFunctions.STDF, 5);
        expect(indicatorAccessLog.open).not.toHaveBeenCalled();
        expect(component.isDirty).toBeTrue();
        expect(component.submittedInvalid).toBeFalse();
        expect(dictionaryService.getAutoAssignCode).toHaveBeenCalled();
      });

      it('restores a read-only pill with an open panel and keeps the stored code', () => {
        const invalid = new Map<string, Set<string>>();
        stored = {
          accessLogID: 5,
          isDirty: false,
          submittedInvalid: true,
          invalidTabAndFields: invalid,
          ruleType: SmarTrackRuleType.Count,
          oid: 0,
          readOnly: true,
          headerConfirmed: true,
          summaryOpen: true,
          formValue: { Header: { Name: 'N', Code: 'K', Title: '' }, Body: {} },
        };
        init('new-Count-5');
        expect(component.submittedInvalid).toBeTrue();
        expect(component.invalidTabAndFields).toBe(invalid);
        expect(component.theForm.disabled).toBeTrue();
        expect(sidebarService.setSmarTrackDefinitionSidebarStatus).toHaveBeenCalledWith(true);
        expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
      });

      it('does not re-allocate when a code allocation is still pending', () => {
        stored = {
          ruleType: SmarTrackRuleType.Count,
          pendingAutoCode: 'P-1',
          settingsOpen: true,
          headerConfirmed: true,
          formValue: { Header: { Name: 'N', Code: null }, Body: {} },
        };
        init('new-Count-5');
        expect(c().settingsOpen()).toBeTrue();
        expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
      });

      it('does not allocate for a restored saved record', () => {
        stored = { ruleType: SmarTrackRuleType.Count, oid: 42, isNewRecord: false, formValue: {} };
        init('42');
        expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
        expect(indicatorService.indicatorDefnGet).not.toHaveBeenCalled();
      });
    });
  });

  describe('loadExisting', () => {
    it('applies a locked record', () => {
      indicatorService.indicatorDefnGet.and.returnValue(
        of({ OID: 42, TypeOfRule: SmarTrackRuleType.Count, Name: 'Loaded', Code: 'L1', IndicatorIdentifier: 'T1', LockID: 8 })
      );
      init('42');
      expect(spinner.show).toHaveBeenCalled();
      expect(spinner.hide).toHaveBeenCalled();
      expect(c().isNewRecord).toBeFalse();
      expect(c().headerConfirmed()).toBeTrue();
      expect(c().committedHeader()).toEqual({ Name: 'Loaded', Code: 'L1', Title: 'T1' });
      expect(component.theData.LockID).toBe(8);
      expect(c().updateMyFooter).toHaveBeenCalledWith({ description: 'Loaded' });
      expect(component.theForm.pristine).toBeTrue();
    });

    it('stays pristine when the Days field echoes the loaded Days term on first render', () => {
      indicatorService.indicatorDefnGet.and.returnValue(
        of({ OID: 42, TypeOfRule: SmarTrackRuleType.DaysAtRisk, DaysAtRiskVariable: term(3), ReferenceDateVar: term(4) })
      );
      init('42');
      c().onDaysChange(term(3));
      expect(indicatorService.indicatorDefnReferenceDate).not.toHaveBeenCalled();
      expect(component.theForm.pristine).toBeTrue();
      indicatorService.indicatorDefnReferenceDate.and.returnValue(of({ OID: 8, Name: 'Admit' }));
      c().onDaysChange(term(5));
      expect(indicatorService.indicatorDefnReferenceDate).toHaveBeenCalledWith(5);
      expect(component.theForm.dirty).toBeTrue();
    });

    it('applies a record without lock fields or header values', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of({ TypeOfRule: SmarTrackRuleType.Count }));
      init('42');
      expect(component.theData.LockID).toBe(0);
      expect(component.theData.LockMessage).toBe('');
      expect(c().committedHeader()).toEqual({ Name: '', Code: '', Title: '' });
    });

    it('announces lock contention and opens read-only on request', () => {
      indicatorService.indicatorDefnGet.and.returnValues(
        of({ TypeOfRule: SmarTrackRuleType.Count, LockMessage: 'Locked by Bob' }),
        of({ TypeOfRule: SmarTrackRuleType.Count, Name: 'RO', LockMessage: 'Locked by Bob' })
      );
      init('42');
      expect(lockedPrompt).toHaveBeenCalledWith(
        jasmine.objectContaining({ OID: 42, LockID: 0, LockMessage: 'Locked by Bob' }),
        jasmine.any(Function)
      );
      expect(component.theData.LockID).toBe(0);
      lockedPrompt.calls.mostRecent().args[1]();
      expect(indicatorService.indicatorDefnGet).toHaveBeenCalledWith(42, true);
      expect(component.isInquiryMode).toBeTrue();
      expect(component.theForm.disabled).toBeTrue();
      expect(c().updateMyFooter).toHaveBeenCalledWith({ name: 'Indicator Definition - Read-Only', description: 'RO' });
    });

    it('treats a blank lock message as no contention', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of({ TypeOfRule: SmarTrackRuleType.Count, LockID: 0, LockMessage: '  ' }));
      init('42');
      expect(lockedPrompt).not.toHaveBeenCalled();
      expect(c().headerConfirmed()).toBeTrue();
    });

    it('refuses an empty response', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of(null));
      init('42');
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Indicator Definition',
        'The indicator could not be opened here.',
        'warning'
      );
      expect(lockingService.removeLock).not.toHaveBeenCalled();
      expect(routerMock.navigate).toHaveBeenCalled();
    });

    it('refuses another rule type and releases the lock its Get took', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of({ TypeOfRule: SmarTrackRuleType.Worklist, LockID: 6 }));
      init('42');
      expect(lockingService.removeLock).toHaveBeenCalledWith(6);
    });

    it('refuses a Manual Entry record', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of({ TypeOfRule: SmarTrackRuleType.ManualIndicator }));
      init('42');
      expect(toastService.genericToast).toHaveBeenCalled();
    });

    it('does not release a lock on a refused read-only load', () => {
      init('42');
      lockingService.removeLock.calls.reset();
      c().releaseLoadedLock({ LockID: 5 }, true);
      c().releaseLoadedLock(undefined, false);
      expect(lockingService.removeLock).not.toHaveBeenCalled();
    });

    it('reports a failed Get and leaves', () => {
      indicatorService.indicatorDefnGet.and.returnValue(throwError(() => new Error('x')));
      init('42');
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Indicator Definition',
        'The indicator could not be opened.',
        'error'
      );
      expect(routerMock.navigate).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy and cleanupPage', () => {
    it('cancels the allocated code on a logout teardown', () => {
      initNamed();
      authenticationService.isUserLoggedIn.and.returnValue(false);
      component.ngOnDestroy();
      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.SmarTrackRules136, 'IND-1');
    });

    it('has nothing to cancel on a logout teardown when no name was entered', () => {
      init();
      authenticationService.isUserLoggedIn.and.returnValue(false);
      component.ngOnDestroy();
      expect(dictionaryService.cancelAutoAssignCode).not.toHaveBeenCalled();
    });

    it('keeps the code when the pill is only left in the background', () => {
      initNamed();
      component.ngOnDestroy();
      expect(dictionaryService.cancelAutoAssignCode).not.toHaveBeenCalled();
    });

    it('does not cancel again after a cleanup', () => {
      initNamed();
      component.cleanupPage();
      dictionaryService.cancelAutoAssignCode.calls.reset();
      authenticationService.isUserLoggedIn.and.returnValue(false);
      component.ngOnDestroy();
      expect(dictionaryService.cancelAutoAssignCode).not.toHaveBeenCalled();
    });

    it('hides an open sidebar on destroy', () => {
      confirmNew();
      c().openSettings();
      component.ngOnDestroy();
      expect(sidebarService.setSmarTrackDefinitionSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('cleanupPage releases the code and the given lock', () => {
      initNamed();
      component.cleanupPage(17);
      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.SmarTrackRules136, 'IND-1');
      expect(lockingService.removeLock).toHaveBeenCalledWith(17);
      expect(component.pageCleanup).toBeTrue();
    });

    it('releaseAutoCode swallows a cancel failure and is idempotent', () => {
      initNamed();
      dictionaryService.cancelAutoAssignCode.and.returnValue(throwError(() => new Error('x')));
      expect(() => c().releaseAutoCode()).not.toThrow();
      c().releaseAutoCode();
      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledTimes(1);
    });
  });

  describe('allocateAutoCode', () => {
    it('does nothing for a saved record', () => {
      init();
      dictionaryService.getAutoAssignCode.calls.reset();
      c().oid = 4;
      c().allocateAutoCode();
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
    });

    it('ignores a blank or failed allocation', () => {
      dictionaryService.getAutoAssignCode.and.returnValue(of(null));
      init();
      c().allocateAutoCode();
      expect(dictionaryService.getAutoAssignCode).toHaveBeenCalled();
      expect(h('Code').value).toBe('');
      expect(c().pendingAutoCode).toBe('');
      dictionaryService.getAutoAssignCode.and.returnValue(throwError(() => new Error('x')));
      c().allocateAutoCode();
      expect(c().pendingAutoCode).toBe('');
    });
  });

  describe('header checks', () => {
    describe('checkName', () => {
      beforeEach(() => init());

      it('trims the name and accepts a unique one', () => {
        h('Name').setValue('  Falls ');
        let result: boolean;
        c().checkName().subscribe((v: boolean) => (result = v));
        expect(h('Name').value).toBe('Falls');
        expect(result).toBeTrue();
        expect(c().lastName).toBe('Falls');
      });

      it('fails a blank or invalid name without a server call', () => {
        h('Name').setValue(null);
        let result: boolean;
        c().checkName().subscribe((v: boolean) => (result = v));
        expect(result).toBeFalse();
        h('Name').setValue('a^b');
        c().checkName().subscribe((v: boolean) => (result = v));
        expect(result).toBeFalse();
        expect(indicatorService.indicatorDefnNameCheck).not.toHaveBeenCalled();
      });

      it('skips the server for the last accepted name', () => {
        c().lastName = 'Falls';
        h('Name').setValue('Falls');
        let result: boolean;
        c().checkName().subscribe((v: boolean) => (result = v));
        expect(result).toBeTrue();
        expect(indicatorService.indicatorDefnNameCheck).not.toHaveBeenCalled();
      });

      it('treats a failed or null check as unique', () => {
        indicatorService.indicatorDefnNameCheck.and.returnValue(throwError(() => new Error('x')));
        h('Name').setValue('A');
        let result: boolean;
        c().checkName().subscribe((v: boolean) => (result = v));
        expect(result).toBeTrue();
        indicatorService.indicatorDefnNameCheck.and.returnValue(of(null));
        h('Name').setValue('B');
        c().checkName().subscribe((v: boolean) => (result = v));
        expect(result).toBeTrue();
      });

      it('flags a duplicate inline on blur', () => {
        indicatorService.indicatorDefnNameCheck.and.returnValue(of('Other term'));
        h('Name').setValue('Falls');
        c().onNameBlur();
        expect(c().duplicateName).toBe('Falls');
        expect(h('Name').getError('customPattern')).toBe('A term already exists with this name.');
        expect(h('Name').touched).toBeTrue();
        expect(c().headerRevision()).toBe(1);
        expect(pending.length).toBe(0);
      });

      it('asks to proceed with a duplicate; Yes accepts it', () => {
        indicatorService.indicatorDefnNameCheck.and.returnValue(of('Other term'));
        h('Name').setValue('Falls');
        let result: boolean;
        c().checkName().subscribe((v: boolean) => (result = v));
        expect(pending[0].title).toBe('Midas');
        expect(pending[0].message).toContain('A term already exists with this name.');
        expect(pending[0].buttons.map((x) => x.buttonType)).toEqual(['secondary', 'primary']);
        answer('yes');
        expect(result).toBeTrue();
        expect(c().lastName).toBe('Falls');
      });

      it('re-allocates a code on Yes when the code was cleared', () => {
        indicatorService.indicatorDefnNameCheck.and.returnValue(of('Other term'));
        c().pendingAutoCode = '';
        h('Code').setValue(null);
        dictionaryService.getAutoAssignCode.calls.reset();
        h('Name').setValue('Falls');
        c().checkName().subscribe();
        answer('yes');
        expect(dictionaryService.getAutoAssignCode).toHaveBeenCalled();
      });

      it('does not re-allocate when a code is pending', () => {
        indicatorService.indicatorDefnNameCheck.and.returnValue(of('Other term'));
        c().pendingAutoCode = 'IND-1';
        h('Code').setValue('');
        dictionaryService.getAutoAssignCode.calls.reset();
        h('Name').setValue('Falls');
        c().checkName().subscribe();
        answer('yes');
        expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
      });

      it('clears the name on No, even after an earlier name was accepted', () => {
        indicatorService.indicatorDefnNameCheck.and.returnValue(of('Other term'));
        c().lastName = 'Original';
        h('Name').setValue('Falls');
        let result: boolean;
        c().checkName().subscribe((v: boolean) => (result = v));
        answer('no');
        expect(h('Name').value).toBe('');
        expect(c().lastName).toBe('');
        expect(result).toBeFalse();
      });

      it('treats a message closed without content as No', () => {
        indicatorService.indicatorDefnNameCheck.and.returnValue(of('Other term'));
        h('Name').setValue('Falls');
        let result: boolean;
        c().checkName().subscribe((v: boolean) => (result = v));
        answer(undefined);
        expect(result).toBeFalse();
      });

      describe('auto code after the name is entered', () => {
        it('allocates the code once a unique name is accepted', () => {
          expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
          h('Name').setValue('Falls');
          c().checkName().subscribe();
          expect(dictionaryService.getAutoAssignCode).toHaveBeenCalledOnceWith(Dictionary.SmarTrackRules136);
          expect(h('Code').value).toBe('IND-1');
          expect(c().pendingAutoCode).toBe('IND-1');
          expect(c().lastCode).toBe('');
        });

        it('allocates the code when the name field is blurred', () => {
          h('Name').setValue('Falls');
          c().onNameBlur();
          expect(dictionaryService.getAutoAssignCode).toHaveBeenCalledTimes(1);
          expect(h('Code').value).toBe('IND-1');
        });

        it('does not allocate for a blank or invalid name', () => {
          h('Name').setValue('   ');
          c().checkName().subscribe();
          h('Name').setValue('a^b');
          c().checkName().subscribe();
          expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
          expect(h('Code').value).toBe('');
        });

        it('does not allocate while a duplicate name is only flagged on blur', () => {
          indicatorService.indicatorDefnNameCheck.and.returnValue(of('Other term'));
          h('Name').setValue('Falls');
          c().onNameBlur();
          expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
        });

        it('does not allocate when a duplicate name is declined', () => {
          indicatorService.indicatorDefnNameCheck.and.returnValue(of('Other term'));
          h('Name').setValue('Falls');
          c().checkName().subscribe();
          answer('no');
          expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
        });

        it('keeps a code the user typed before the name', () => {
          h('Code').setValue('MY1');
          h('Name').setValue('Falls');
          c().checkName().subscribe();
          expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
          expect(h('Code').value).toBe('MY1');
        });

        it('allocates only once when the name is changed again', () => {
          h('Name').setValue('Falls');
          c().checkName().subscribe();
          h('Name').setValue('Falls v2');
          c().checkName().subscribe();
          expect(dictionaryService.getAutoAssignCode).toHaveBeenCalledTimes(1);
          expect(h('Code').value).toBe('IND-1');
        });

        it('does not allocate for a saved record', () => {
          c().oid = 42;
          h('Name').setValue('Falls');
          c().checkName().subscribe();
          expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
        });
      });
    });

    describe('checkCode', () => {
      beforeEach(() => initNamed());

      it('trims, releases a replaced auto code and accepts a unique code', () => {
        h('Code').setValue(' NEW1 ');
        let result: boolean;
        c().checkCode().subscribe((v: boolean) => (result = v));
        expect(h('Code').value).toBe('NEW1');
        expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.SmarTrackRules136, 'IND-1');
        expect(result).toBeTrue();
        expect(c().lastCode).toBe('NEW1');
      });

      it('returns the cached validity for the last checked code', () => {
        c().lastCode = 'IND-1';
        let result: boolean;
        c().checkCode().subscribe((v: boolean) => (result = v));
        expect(result).toBeTrue();
        expect(indicatorService.indicatorDefnCodeCheck).not.toHaveBeenCalled();
      });

      it('fails blank and reserved codes without a server call', () => {
        h('Code').setValue(null);
        let result: boolean;
        c().checkCode().subscribe((v: boolean) => (result = v));
        expect(result).toBeFalse();
        h('Code').setValue('AB:123');
        c().checkCode().subscribe((v: boolean) => (result = v));
        expect(result).toBeFalse();
        expect(c().lastCode).toBe('AB:123');
        expect(indicatorService.indicatorDefnCodeCheck).not.toHaveBeenCalled();
      });

      it('blocks a duplicate code with the holder name', () => {
        indicatorService.indicatorDefnCodeCheck.and.returnValue(of('Falls rate'));
        let result: boolean;
        c().onCodeBlur();
        c().checkCode().subscribe((v: boolean) => (result = v));
        expect(result).toBeFalse();
        expect(h('Code').getError('customPattern')).toBe('This code is already assigned to Falls rate.');
      });

      it('treats a failed or null check as unique', () => {
        indicatorService.indicatorDefnCodeCheck.and.returnValue(throwError(() => new Error('x')));
        let result: boolean;
        c().checkCode().subscribe((v: boolean) => (result = v));
        expect(result).toBeTrue();
        indicatorService.indicatorDefnCodeCheck.and.returnValue(of(null));
        h('Code').setValue('X2');
        c().checkCode().subscribe((v: boolean) => (result = v));
        expect(result).toBeTrue();
      });
    });

    describe('checkTitle', () => {
      beforeEach(() => init());

      it('allows a blank title without a server call', () => {
        let result: boolean;
        c().checkTitle().subscribe((v: boolean) => (result = v));
        expect(result).toBeTrue();
        c().lastTitle = 'Old';
        h('Title').setValue('  ');
        c().checkTitle().subscribe((v: boolean) => (result = v));
        expect(h('Title').value).toBe('');
        expect(c().lastTitle).toBe('');
        expect(result).toBeTrue();
        expect(indicatorService.indicatorDefnTitleCheck).not.toHaveBeenCalled();
      });

      it('fails an invalid title locally', () => {
        h('Title').setValue('a^b');
        let result: boolean;
        c().checkTitle().subscribe((v: boolean) => (result = v));
        expect(result).toBeFalse();
      });

      it('blocks a duplicate title', () => {
        indicatorService.indicatorDefnTitleCheck.and.returnValue(of(true));
        h('Title').setValue('Dup');
        c().onTitleBlur();
        expect(h('Title').getError('customPattern')).toContain('This indicator title already exists');
      });

      it('treats a failed check as unique', () => {
        indicatorService.indicatorDefnTitleCheck.and.returnValue(throwError(() => new Error('x')));
        h('Title').setValue('T');
        let result: boolean;
        c().checkTitle().subscribe((v: boolean) => (result = v));
        expect(result).toBeTrue();
      });

      it('handles a null title', () => {
        h('Title').setValue(null);
        let result: boolean;
        c().checkTitle().subscribe((v: boolean) => (result = v));
        expect(result).toBeTrue();
      });
    });

    describe('confirmHeader', () => {
      it('enables the body for the type once the header is valid', () => {
        confirmNew('Count');
        expect(c().headerConfirmed()).toBeTrue();
        expect(c().headerSubmitted).toBeTrue();
        expect(b('MonitorType').enabled).toBeTrue();
        expect(b('TargetTable').disabled).toBeTrue();
        expect(b('Numerator').disabled).toBeTrue();
        expect(c().committedHeader()).toEqual({ Name: 'Falls', Code: 'IND-1', Title: '' });
      });

      it('stops at an invalid name', () => {
        init();
        let result: boolean;
        c().confirmHeader().subscribe((v: boolean) => (result = v));
        expect(result).toBeFalse();
        expect(c().headerConfirmed()).toBeFalse();
        expect(indicatorService.indicatorDefnCodeCheck).not.toHaveBeenCalled();
      });

      it('stops at an invalid code', () => {
        init();
        h('Name').setValue('Falls');
        h('Code').setValue('AB:123');
        let result: boolean;
        c().confirmHeader().subscribe((v: boolean) => (result = v));
        expect(result).toBeFalse();
        expect(indicatorService.indicatorDefnTitleCheck).not.toHaveBeenCalled();
      });

      it('does not confirm when No is answered to the duplicate-name prompt', () => {
        init();
        // A unique name was accepted on blur first, then replaced by a duplicate one.
        h('Name').setValue('Unique');
        c().onNameBlur();
        indicatorService.indicatorDefnNameCheck.and.returnValue(of('Other term'));
        h('Name').setValue('Falls');
        c().onNameBlur();
        h('Code').setValue('X1');
        let result: boolean;
        c().confirmHeader().subscribe((v: boolean) => (result = v));
        answer('no');
        expect(result).toBeFalse();
        expect(c().headerConfirmed()).toBeFalse();
        expect(h('Name').value).toBe('');
        expect(b('MonitorType').disabled).toBeTrue();
      });

      it('clears the name and keeps the committed header when No is answered after Confirm', () => {
        confirmNew();
        indicatorService.indicatorDefnNameCheck.and.returnValue(of('Other term'));
        h('Name').setValue('Dup');
        let result: boolean;
        c().confirmHeader().subscribe((v: boolean) => (result = v));
        answer('no');
        expect(result).toBeFalse();
        expect(h('Name').value).toBe('');
        expect(c().headerName).toBe('Falls');
      });

      it('re-commits the header when already confirmed', () => {
        confirmNew();
        h('Title').setValue('New title');
        c().onConfirmHeader();
        expect(c().headerTitle).toBe('New title');
        expect(c().headerName).toBe('Falls');
        expect(c().headerCode).toBe('IND-1');
      });
    });

    describe('headerError', () => {
      beforeEach(() => init());

      it('is blank for an unknown or valid control', () => {
        expect(c().headerError('Nope', 'Nope')).toBe('');
        h('Name').setValue('Falls');
        expect(c().headerError('Name', 'Name')).toBe('');
      });

      it('waits for touch or submit', () => {
        expect(c().headerError('Name', 'Name')).toBe('');
      });

      it('shows Required, or the validator message', () => {
        h('Name').markAsTouched();
        // Required waits for Confirm/Save — touching the field is not enough.
        expect(c().headerError('Name', 'Name')).toBe('');
        c().headerSubmitted = true;
        expect(c().headerError('Name', 'Name')).toBe(INDICATOR_REQUIRED_MSG);
        c().headerSubmitted = false;
        // Any other error still shows as soon as the field is touched.
        h('Name').setValue('a^b');
        expect(c().headerError('Name', 'Name')).toContain('Cannot contain');
        h('Name').markAsUntouched();
        component.submittedInvalid = true;
        expect(c().headerError('Name', 'Name')).toContain('Cannot contain');
      });

      it('falls back to blank when no message resolves', () => {
        spyOn(Utilities, 'validationError').and.returnValue(false);
        c().headerSubmitted = true;
        h('Name').setValue('a^b');
        expect(c().headerError('Name', 'Name')).toBe('');
      });
    });

    describe('canEditRestrictions', () => {
      it('requires a valid, accepted name', () => {
        init();
        h('Name').setValue(null);
        expect(c().canEditRestrictions).toBeFalse();
        h('Name').setValue('Falls');
        expect(c().canEditRestrictions).toBeFalse();
        c().lastName = 'Falls';
        expect(c().canEditRestrictions).toBeTrue();
        h('Name').setValue('a^b');
        c().lastName = 'a^b';
        expect(c().canEditRestrictions).toBeFalse();
      });
    });
  });

  describe('per-type behaviour', () => {
    describe('applyType', () => {
      it('keeps the body disabled before Confirm', () => {
        init();
        b('MonitorType').enable();
        c().applyType();
        expect(c().bodyForm.disabled).toBeTrue();
      });

      it('makes the DAR reference date read-only', () => {
        confirmNew('DaysAtRisk');
        expect(b('DaysAtRiskVariable').enabled).toBeTrue();
        expect(b('ReferenceDateVar').disabled).toBeTrue();
      });

      it('enables the Rate grids', () => {
        confirmNew('Rate');
        expect(b('Numerator').enabled).toBeTrue();
        expect(b('Conditions').disabled).toBeTrue();
      });
    });

    describe('onMonitorChange', () => {
      beforeEach(() => confirmNew('Count'));

      it('ignores blank and unchanged values', () => {
        c().onMonitorChange(null);
        expect(c().monitor()).toBeNull();
        c().onMonitorChange(SmarTrackMonitorType.MonitorModule);
        b('TargetTable').setValue(term(5));
        c().onMonitorChange(SmarTrackMonitorType.MonitorModule);
        expect(b('TargetTable').value).toEqual(term(5));
      });

      it('sets the monitor, clears Module and enables it for module monitors', () => {
        c().onMonitorChange(SmarTrackMonitorType.MonitorMultiple);
        expect(b('MonitorType').value).toBe(SmarTrackMonitorType.MonitorMultiple);
        expect(b('MonitorType').dirty).toBeTrue();
        expect(b('TargetTable').enabled).toBeTrue();
        expect(c().moduleLabel()).toBe('Multiple');
        expect(c().moduleFilter()).toBe(DictFilter.SmarTrackDefnMultiples);
        expect(c().monitorHelp()).toContain('multi-select');
        c().onMonitorChange(SmarTrackMonitorType.MonitorEncounters);
        expect(b('TargetTable').disabled).toBeTrue();
        expect(c().moduleLabel()).toBe('Module');
        expect(c().moduleFilter()).toBe(DictFilter.SmarTrackDefnEpisodes);
      });

      it('has no help for an unknown monitor', () => {
        expect(c().monitorHelp()).toBe('');
        c().monitor.set(SmarTrackMonitorType.NotApplicable);
        expect(c().monitorHelp()).toBe('');
      });
    });

    describe('onDisplayWhereChange', () => {
      it('sets the value from the event, defaulting to After', () => {
        confirmNew();
        c().onDisplayWhereChange(new CustomEvent('x', { detail: SmarTrackDisplayWhere.Before }));
        expect(c().displayWhere()).toBe(SmarTrackDisplayWhere.Before);
        expect(b('DisplaySymbolWhere').dirty).toBeTrue();
        c().onDisplayWhereChange(null);
        expect(b('DisplaySymbolWhere').value).toBe(SmarTrackDisplayWhere.After);
      });

      it('leaves the form pristine when the radio group echoes the current value on load', () => {
        indicatorService.indicatorDefnGet.and.returnValue(
          of({ OID: 42, TypeOfRule: SmarTrackRuleType.Count, DisplaySymbolWhere: SmarTrackDisplayWhere.Before })
        );
        init('42');
        c().openSettings();
        sidebarAction$.next({ type: 'displayWhere', value: SmarTrackDisplayWhere.Before });
        expect(b('DisplaySymbolWhere').dirty).toBeFalse();
        expect(component.theForm.pristine).toBeTrue();
        sidebarAction$.next({ type: 'displayWhere', value: SmarTrackDisplayWhere.After });
        expect(b('DisplaySymbolWhere').dirty).toBeTrue();
        expect(component.theForm.dirty).toBeTrue();
      });
    });

    describe('function filter handlers', () => {
      beforeEach(() => confirmNew('Sum'));

      it('onModuleChange sets the filter unless patching', () => {
        c().patching = true;
        c().onModuleChange(term(1, 'Employee Health'));
        expect(c().defaultFunctionFilter()).toBe(DictFilter.SmarTrackDefnAnyFunctions);
        c().patching = false;
        c().onModuleChange(term(1, 'Employee Health'));
        expect(c().defaultFunctionFilter()).toBe(DictFilter.SmarTrackDefnEmpHealthFunctions);
      });

      it('onSumChange switches the filter and clears an incompatible function', () => {
        c().patching = true;
        c().onSumChange(term(1, "Worker's Comp"));
        expect(c().defaultFunctionFilter()).toBe(DictFilter.SmarTrackDefnAnyFunctions);
        c().patching = false;
        b('DefaultFunction').setValue(term(77));
        c().onSumChange(term(1, "Worker's Comp claims"));
        expect(c().defaultFunctionFilter()).toBe(DictFilter.SmarTrackDefnWorkersCompFunctions);
        expect(b('DefaultFunction').value).toBeNull();
        c().onSumChange(term(1, "Worker's Comp"));
        expect(c().defaultFunctionFilter()).toBe(DictFilter.SmarTrackDefnWorkersCompFunctions);
        c().onSumChange(null);
        expect(c().defaultFunctionFilter()).toBe(DictFilter.SmarTrackDefnDefaultFunctions);
      });

      it('onDaysChange derives the reference date', () => {
        c().patching = true;
        c().onDaysChange(term(1));
        expect(indicatorService.indicatorDefnReferenceDate).not.toHaveBeenCalled();
        c().patching = false;
        b('ReferenceDateVar').setValue(term(2));
        c().onDaysChange(null);
        expect(b('ReferenceDateVar').value).toBeNull();
        indicatorService.indicatorDefnReferenceDate.and.returnValue(of({ OID: 8, Name: 'Admit' }));
        c().onDaysChange(term(1));
        expect(indicatorService.indicatorDefnReferenceDate).toHaveBeenCalledWith(1);
        expect(b('ReferenceDateVar').value).toEqual({ OID: 8, Name: 'Admit', Code: '' });
        expect(b('ReferenceDateVar').dirty).toBeTrue();
      });

      it('onDaysChange keeps the prior date when the derivation fails', () => {
        b('ReferenceDateVar').setValue(term(2));
        indicatorService.indicatorDefnReferenceDate.and.returnValue(throwError(() => new Error('x')));
        c().onDaysChange(term(1));
        expect(b('ReferenceDateVar').value).toEqual(term(2));
      });
    });

    describe('onCopyFromChange', () => {
      beforeEach(() => confirmNew('Count'));

      it('ignores patching, a completed copy and an empty term', () => {
        c().patching = true;
        c().onCopyFromChange(term(5));
        c().patching = false;
        c().onCopyFromChange({ OID: 0 });
        c().copied.set(true);
        c().onCopyFromChange(term(5));
        expect(indicatorService.indicatorDefnCopy).not.toHaveBeenCalled();
      });

      it('does nothing for an empty source', () => {
        c().onCopyFromChange(term(5));
        expect(spinner.hide).toHaveBeenCalled();
        expect(c().copied()).toBeFalse();
      });

      it('copies the body, keeps Name and Code and clears Title', () => {
        h('Title').setValue('Mine');
        b('CopyFrom').setValue(term(5, 'Source'));
        indicatorService.indicatorDefnCopy.and.returnValue(
          of({ TypeOfRule: SmarTrackRuleType.Count, MonitorType: SmarTrackMonitorType.MonitorEncounters, OID: 5, LockID: 3 })
        );
        c().onCopyFromChange(term(5, 'Source'));
        expect(c().copied()).toBeTrue();
        expect(h('Name').value).toBe('Falls');
        expect(h('Title').value).toBe('');
        expect(b('CopyFrom').value).toEqual(term(5, 'Source'));
        expect(c().baseRecord.OID).toBe(0);
        expect(c().copiedFromName).toBe('Source');
      });

      it('shows the copied Note in Notes and saves what Notes holds', () => {
        b('CopyFrom').setValue(term(5, 'Source'));
        indicatorService.indicatorDefnCopy.and.returnValue(
          of({ TypeOfRule: SmarTrackRuleType.Count, MonitorType: SmarTrackMonitorType.MonitorEncounters, Note: 'From source' })
        );
        c().onCopyFromChange(term(5, 'Source'));
        expect(b('Notes').value).toBe('From source');
        b('Notes').setValue('');
        expect(component.buildPayload().Note).toBe('');
      });

      it('reports a failed copy', () => {
        indicatorService.indicatorDefnCopy.and.returnValue(throwError(() => new Error('x')));
        c().onCopyFromChange(term(5));
        expect(toastService.genericToast).toHaveBeenCalledWith(
          'Copy From',
          'The selected indicator could not be copied.',
          'error'
        );
      });
    });

    describe('applyRecord', () => {
      beforeEach(() => confirmNew('Count'));

      it('patches a full Rate record', () => {
        c().applyRecord(
          {
            TypeOfRule: SmarTrackRuleType.Rate,
            Numerator: term(1),
            NumeratorOtherVars: [{ OperatorForNumOth: '-', NumeratorOtherVars: term(2) }],
            Denominator: term(3),
            DenominatorOtherVars: [{ OperatorForDenOth: '+', DenominatorOtherVars: term(4) }],
            TargetValue: '5',
            Factor: '1000',
            DecimalPlc: '2',
            DisplaySymbol: '%',
            DisplaySymbolWhere: SmarTrackDisplayWhere.Before,
            Active: false,
            QualifyingConditions: [condition()],
            IndicatorRestrictions: [{ IndicatorRestrictions: term(6) }],
          },
          false
        );
        expect(c().ruleType()).toBe(SmarTrackRuleType.Rate);
        expect(c().numeratorRows.length).toBe(2);
        expect(c().numeratorRows.at(1).value).toEqual({ op: '-', term: term(2) });
        expect(c().denominatorRows.length).toBe(2);
        expect(b('Factor').value).toBe('1000');
        expect(c().displayWhere()).toBe(SmarTrackDisplayWhere.Before);
        expect(c().restrictions().length).toBe(1);
        expect(c().conditions().length).toBe(1);
        expect(c().defaultFunctionFilter()).toBe(DictFilter.SmarTrackDefnAnyFunctions);
        expect(c().patching).toBeFalse();
      });

      it('applies defaults for a sparse record and keeps the type for an unknown one', () => {
        c().restrictions.set([{ IndicatorRestrictions: term(6) }]);
        c().applyRecord({ TypeOfRule: SmarTrackRuleType.Worklist }, true);
        expect(c().ruleType()).toBe(SmarTrackRuleType.Count);
        expect(c().monitor()).toBeNull();
        expect(b('Factor').value).toBe('100');
        expect(b('DecimalPlc').value).toBe('0');
        expect(b('Active').value).toBeTrue();
        expect(c().restrictions().length).toBe(1);
        c().applyRecord({}, false);
        expect(c().restrictions()).toEqual([]);
        expect(c().conditions()).toEqual([]);
      });

      it('keeps the module only for module monitors and derives the Count filter from it', () => {
        c().applyRecord(
          {
            TypeOfRule: SmarTrackRuleType.Count,
            MonitorType: SmarTrackMonitorType.MonitorModule,
            TargetTable: term(10, 'Employee Health'),
          },
          false
        );
        expect(b('TargetTable').value).toEqual(term(10, 'Employee Health'));
        expect(c().defaultFunctionFilter()).toBe(DictFilter.SmarTrackDefnEmpHealthFunctions);
        c().applyRecord(
          { TypeOfRule: SmarTrackRuleType.Count, MonitorType: SmarTrackMonitorType.MonitorRegistrants, TargetTable: term(10) },
          false
        );
        expect(b('TargetTable').value).toBeNull();
        expect(c().defaultFunctionFilter()).toBe(DictFilter.SmarTrackDefnDefaultFunctions);
        c().applyRecord({ TypeOfRule: SmarTrackRuleType.Count, MonitorType: SmarTrackMonitorType.MonitorRegistrants }, false);
        expect(c().defaultFunctionFilter()).toBe(DictFilter.SmarTrackDefnAnyFunctions);
      });

      it('derives the Sum and DAR filters from their variables', () => {
        c().applyRecord({ TypeOfRule: SmarTrackRuleType.Sum, SumVariable: term(1, 'X') }, false);
        expect(c().defaultFunctionFilter()).toBe(DictFilter.SmarTrackDefnDefaultFunctions);
        c().applyRecord({ TypeOfRule: SmarTrackRuleType.DaysAtRisk, DaysAtRiskVariable: term(1, "worker's comp") }, false);
        expect(c().defaultFunctionFilter()).toBe(DictFilter.SmarTrackDefnWorkersCompFunctions);
      });

      it('normalises terms missing Name and Code', () => {
        c().applyRecord({ TypeOfRule: SmarTrackRuleType.Sum, SumVariable: { OID: 4 } as DictTerm }, false);
        expect(b('SumVariable').value).toEqual({ OID: 4, Name: '', Code: '' });
      });

      it('patches Notes from the record Note, and clears it when the record has none', () => {
        c().applyRecord({ TypeOfRule: SmarTrackRuleType.Count, Note: 'Line one\r\nLine two' }, false);
        expect(b('Notes').value).toBe('Line one\r\nLine two');
        c().applyRecord({ TypeOfRule: SmarTrackRuleType.Count }, false);
        expect(b('Notes').value).toBe('');
      });
    });
  });

  describe('Rate grids', () => {
    beforeEach(() => confirmNew('Rate'));

    describe('canAddGridRow / addGridRow', () => {
      it('allows the first row, then only after a valid term', () => {
        const rows = c().numeratorRows;
        expect(c().canAddGridRow(rows)).toBeTrue();
        c().addGridRow(rows);
        expect(rows.length).toBe(1);
        expect(component.theForm.dirty).toBeTrue();
        expect(c().canAddGridRow(rows)).toBeFalse();
        c().addGridRow(rows);
        expect(rows.length).toBe(1);
        rows.at(0).get('term').setValue(term(1));
        expect(c().canAddGridRow(rows)).toBeTrue();
        rows.at(0).get('op').setValue('*');
        expect(c().canAddGridRow(rows)).toBeFalse();
      });

      it('never allows a row in inquiry mode', () => {
        component.isInquiryMode = true;
        expect(c().canAddGridRow(c().numeratorRows)).toBeFalse();
      });
    });

    describe('openIndicatorSearch', () => {
      it('does nothing in inquiry mode', () => {
        component.isInquiryMode = true;
        c().openIndicatorSearch(c().numeratorRows, 'Numerator');
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('pre-checks existing indicators (excluding self) and syncs the grid to the selection', () => {
        c().oid = 99;
        const rows: UntypedFormArray = c().numeratorRows;
        rows.push(c().newGridRow('-', term(1)));
        rows.push(c().newGridRow('+', { OID: 2, Name: '', Code: '' }));
        rows.push(c().newGridRow('+', term(99)));
        rows.push(c().newGridRow('+', null));
        const ref = modalRef({ isClosedByXButton: false, selectedData: [] });
        c().openIndicatorSearch(rows, 'Numerator');
        const [type, options] = modalService.show.calls.mostRecent().args;
        expect(type).toBe(DictlookupSelectValueComponent);
        expect(options.initialState.ignoreList).toEqual([
          { OID: 1, Name: 'Term 1', Code: 'C1' },
          { OID: 2, Name: '', Code: '' },
        ]);
        expect(options.initialState.fieldLabelText).toBe('Add indicators — Numerator');
        component.theForm.markAsPristine();
        ref.content.selectedData = [
          { OID: '1', Name: 'Term 1', Code: 'C1' },
          { OID: '5', Name: 'Five', Code: 'F' },
          { OID: '99', Name: 'Self', Code: 'S' },
          { OID: null, Name: 'Bad' },
          null,
        ];
        ref.onHide.next();
        const oids = rows.controls.map((r) => r.get('term').value?.OID ?? null);
        expect(oids).toEqual([1, null, 5]);
        expect(rows.at(0).get('op').value).toBe('-');
        expect(rows.at(2).get('term').value).toEqual({ OID: 5, Name: 'Five', Code: 'F' });
        expect(component.theForm.dirty).toBeTrue();
      });

      it('leaves the grid unchanged when the selection matches', () => {
        const rows: UntypedFormArray = c().numeratorRows;
        rows.push(c().newGridRow('+', term(1)));
        const ref = modalRef({ isClosedByXButton: false, selectedData: [term(1)] });
        c().openIndicatorSearch(rows, 'Numerator');
        component.theForm.markAsPristine();
        ref.onHide.next();
        expect(rows.length).toBe(1);
        expect(component.theForm.pristine).toBeTrue();
      });

      it('handles a null selection as empty', () => {
        const rows: UntypedFormArray = c().numeratorRows;
        rows.push(c().newGridRow('+', term(1)));
        const ref = modalRef({ isClosedByXButton: false, selectedData: null });
        c().openIndicatorSearch(rows, 'Numerator');
        ref.onHide.next();
        expect(rows.length).toBe(0);
      });

      it('ignores a modal closed by X or without content', () => {
        const rows: UntypedFormArray = c().numeratorRows;
        rows.push(c().newGridRow('+', term(1)));
        let ref = modalRef({ isClosedByXButton: true, selectedData: [] });
        c().openIndicatorSearch(rows, 'Numerator');
        ref.onHide.next();
        ref = modalRef(null);
        c().openIndicatorSearch(rows, 'Numerator');
        ref.onHide.next();
        expect(rows.length).toBe(1);
      });
    });

    describe('removeGridRow / setGridOp', () => {
      it('removes a row and marks dirty', () => {
        const rows: UntypedFormArray = c().numeratorRows;
        rows.push(c().newGridRow('+', term(1)));
        component.theForm.markAsPristine();
        c().removeGridRow(rows, 0);
        expect(rows.length).toBe(0);
        expect(component.theForm.dirty).toBeTrue();
      });

      it('sets the operator only when it changes on an enabled row', () => {
        const row = c().newGridRow('+', term(1));
        c().setGridOp(null, '-');
        c().setGridOp(row, '+');
        expect(row.get('op').dirty).toBeFalse();
        row.get('op').disable();
        c().setGridOp(row, '-');
        expect(row.get('op').value).toBe('+');
        row.get('op').enable();
        c().setGridOp(row, '-');
        expect(row.get('op').value).toBe('-');
        expect(row.get('op').dirty).toBeTrue();
        expect(component.theForm.dirty).toBeTrue();
      });
    });

    describe('gridRowError', () => {
      it('reports a touched or submitted row error only', () => {
        const row = c().newGridRow('+', null);
        expect(c().gridRowError(null, 'term', 'Indicator')).toBe('');
        expect(c().gridRowError(row, 'op', 'Op')).toBe('');
        expect(c().gridRowError(row, 'term', 'Indicator')).toBe('');
        component.submittedInvalid = true;
        expect(c().gridRowError(row, 'term', 'Indicator')).toBe('Indicator is required');
        component.submittedInvalid = false;
        row.get('term').markAsTouched();
        spyOn(Utilities, 'validationError').and.returnValue(false);
        expect(c().gridRowError(row, 'term', 'Indicator')).toBe('');
        row.get('term').disable();
        expect(c().gridRowError(row, 'term', 'Indicator')).toBe('');
      });
    });

    describe('termHasValue', () => {
      it('requires a positive OID', () => {
        expect(c().termHasValue(term(1))).toBeTrue();
        expect(c().termHasValue({ OID: 0 })).toBeFalse();
        expect(c().termHasValue(null)).toBeFalse();
      });
    });

    describe('openRateIndicatorDetails', () => {
      it('ignores an empty term', () => {
        c().openRateIndicatorDetails(null);
        expect(indicatorService.indicatorDefnCopy).not.toHaveBeenCalled();
      });

      it('opens the rate info modal with the fetched data', () => {
        indicatorService.indicatorDefnCopy.and.returnValue(of({ Name: 'Data' }));
        c().openRateIndicatorDetails(term(3, 'Three', 'T3'));
        const [type, options] = modalService.show.calls.mostRecent().args;
        expect(type).toBe(IndicatorRateInfoModalComponent);
        expect(options.initialState).toEqual(
          jasmine.objectContaining({ indicatorName: 'Three', indicatorCode: 'T3', indicatorData: { Name: 'Data' } })
        );
      });

      it('opens it with null data when the fetch fails or returns nothing', () => {
        indicatorService.indicatorDefnCopy.and.returnValue(throwError(() => new Error('x')));
        c().openRateIndicatorDetails({ OID: 3 });
        expect(modalService.show.calls.mostRecent().args[1].initialState).toEqual(
          jasmine.objectContaining({ indicatorName: '', indicatorCode: '', indicatorData: null })
        );
        indicatorService.indicatorDefnCopy.and.returnValue(of(undefined));
        c().openRateIndicatorDetails({ OID: 3 });
        expect(modalService.show.calls.mostRecent().args[1].initialState.indicatorData).toBeNull();
      });
    });

    describe('numeratorError', () => {
      it('shows the numerator message only after a submit', () => {
        expect(c().numeratorError).toBe('');
        component.submittedInvalid = true;
        expect(c().numeratorError).toBe('You must make an entry in the Numerator field before data can be saved.');
        c().numeratorRows.push(c().newGridRow('+', term(1)));
        expect(c().numeratorError).toBe('');
        c().numeratorRows.clear();
        c().numeratorRows.push(c().newGridRow('*', term(1)));
        expect(c().numeratorError).toBe('');
        c().numeratorRows.disable();
        expect(c().numeratorError).toBe('');
      });
    });
  });

  describe('bodyError', () => {
    beforeEach(() => confirmNew('Sum'));

    it('is blank for unknown, valid, disabled or untouched controls', () => {
      expect(c().bodyError('Nope', 'x')).toBe('');
      expect(c().bodyError('DisplaySymbol', 'x')).toBe('');
      expect(c().bodyError('MonitorType', 'x')).toBe('');
      expect(c().bodyError('SumVariable', 'Sum')).toBe('');
    });

    it('uses the short Required message for Sum / Days fields', () => {
      component.submittedInvalid = true;
      expect(c().bodyError('SumVariable', 'Sum')).toBe(INDICATOR_REQUIRED_MSG);
    });

    it('does not show a Required message before Save, even once the field is touched', () => {
      b('SumVariable').markAsTouched();
      expect(c().bodyError('SumVariable', 'Sum')).toBe('');
    });

    it('uses the validator message otherwise', () => {
      component.submittedInvalid = true;
      expect(c().bodyError('ReferenceDateVar', 'Reference date')).toBe('Reference date is required');
      spyOn(Utilities, 'validationError').and.returnValue('');
      expect(c().bodyError('ReferenceDateVar', 'Reference date')).toBe('');
    });

    it('monitorError and conditionsError', () => {
      confirmNew('Count');
      expect(c().monitorError).toBe('');
      component.submittedInvalid = true;
      expect(c().monitorError).toBe(INDICATOR_REQUIRED_MSG);
      expect(c().conditionsError).toBe('');
    });
  });

  describe('conditions', () => {
    beforeEach(() => confirmNew('Count'));

    it('onConditionsChange stores the rows and syncs the control', () => {
      c().onConditionsChange([condition()]);
      expect(b('Conditions').value.length).toBe(1);
      expect(c().ruleSummary().items.length).toBe(1);
      c().onConditionsChange(null);
      expect(c().conditions()).toEqual([]);
    });

    it('onConditionsValidity feeds the validator', () => {
      c().onConditionsChange([condition()]);
      c().onConditionsValidity(false);
      expect(b('Conditions').getError('customPattern')).toBe('Correct the highlighted condition errors.');
    });

    it('onConditionsEdited marks dirty', () => {
      c().onConditionsEdited();
      expect(b('Conditions').dirty).toBeTrue();
      expect(component.theForm.dirty).toBeTrue();
    });

    it('tolerates a missing form', () => {
      component.theForm = new UntypedFormGroup({});
      expect(() => c().conditionsControlSync()).not.toThrow();
      component.theForm = null;
      expect(() => c().onConditionsEdited()).not.toThrow();
      component.theForm = new UntypedFormGroup({});
    });
  });

  describe('onRestrictionsChanged', () => {
    it('stores the restrictions and marks dirty', () => {
      confirmNew();
      c().onRestrictionsChanged([{ IndicatorRestrictions: term(1) }]);
      expect(c().restrictions().length).toBe(1);
      expect(component.theForm.dirty).toBeTrue();
    });
  });

  describe('simple getters', () => {
    it('isSaved, fieldLength, canConfirm, isActive', () => {
      init();
      expect(c().isSaved).toBeFalse();
      h('Name').setValue(null);
      expect(c().fieldLength('Name')).toBe(0);
      expect(c().canConfirm).toBeFalse();
      h('Name').setValue('Falls');
      expect(c().fieldLength('Name')).toBe(5);
      expect(c().canConfirm).toBeTrue();
      component.isInquiryMode = true;
      expect(c().canConfirm).toBeFalse();
      expect(c().isActive).toBeTrue();
      expect(c().pageTitle()).toBe('New Count Indicator');
      c().savedName.set('Saved');
      expect(c().pageTitle()).toBe('Saved');
      expect(c().typeLabel()).toBe('Count');
    });

    it('shows Active (the heading status and toggle) only for types that carry it', () => {
      ['Count', 'Sum', 'DaysAtRisk'].forEach((type) => {
        confirmNew(type);
        expect(c().shows('Active')).withContext(type).toBeTrue();
      });
      confirmNew('Rate');
      expect(c().shows('Active')).toBeFalse();
    });

    it('openHelp loads the help document', () => {
      init();
      c().openHelp();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('SmarTrackReporting_IndicatorRuleDefn');
    });

    it('copiedFromName is blank until copied', () => {
      init();
      expect(c().copiedFromName).toBe('');
      c().copied.set(true);
      expect(c().copiedFromName).toBe('');
    });
  });

  describe('commitHeader', () => {
    it('stores blank strings for null header values', () => {
      init();
      c().headerForm.patchValue({ Name: null, Code: null, Title: null });
      c().commitHeader();
      expect(c().committedHeader()).toEqual({ Name: '', Code: '', Title: '' });
    });
  });

  describe('openDetails', () => {
    it('does nothing before Confirm', () => {
      init();
      c().openDetails();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('opens once and keeps edits when saved', () => {
      confirmNew();
      const ref = modalRef({ saved: true });
      c().openDetails();
      c().openDetails();
      expect(modalService.show).toHaveBeenCalledTimes(1);
      const [type, options] = modalService.show.calls.mostRecent().args;
      expect(type).toBe(IndicatorDetailsModalComponent);
      expect(options.initialState.typeLabel).toBe('Count');
      expect(options.initialState.errorFor('Name', 'Name')).toBe('');
      let saved: boolean;
      options.initialState.save().subscribe((v: boolean) => (saved = v));
      expect(saved).toBeTrue();
      h('Title').setValue('Edited');
      ref.onHidden.next();
      expect(h('Title').value).toBe('Edited');
      expect(c().detailsOpen).toBeFalse();
    });

    it('restores the snapshot when cancelled', () => {
      confirmNew();
      const ref = modalRef(null);
      c().openDetails();
      h('Title').setValue('Edited');
      c().lastTitle = 'Edited';
      ref.onHidden.next();
      expect(h('Title').value).toBe('');
      expect(c().lastTitle).toBe('');
      expect(c().lastCode).toBe('IND-1');
    });

    it('flags a duplicate name inline on blur in the modal', () => {
      confirmNew();
      modalRef(null);
      c().openDetails();
      const { initialState } = modalService.show.calls.mostRecent().args[1];
      indicatorService.indicatorDefnNameCheck.and.returnValue(of('Other term'));
      h('Name').setValue('Dup');
      initialState.nameBlur();
      expect(initialState.errorFor('Name', 'Indicator name')).toBe('A term already exists with this name.');
      expect(pending.length).toBe(0);
    });

    it('does not save the modal and clears the name when No is answered to the duplicate-name prompt', () => {
      confirmNew();
      const ref = modalRef({ saved: false });
      c().openDetails();
      const { initialState } = modalService.show.calls.mostRecent().args[1];
      indicatorService.indicatorDefnNameCheck.and.returnValue(of('Other term'));
      h('Name').setValue('Dup');
      let saved: boolean;
      initialState.save().subscribe((v: boolean) => (saved = v));
      answer('no');
      expect(saved).toBeFalse();
      expect(h('Name').value).toBe('');
      expect(c().headerName).toBe('Falls');
      // Cancelling the modal afterwards brings back the confirmed name with no duplicate flag left over.
      ref.onHidden.next();
      expect(h('Name').value).toBe('Falls');
      expect(c().lastName).toBe('Falls');
      expect(c().duplicateName).toBe('');
    });

    it('forces a code re-check when the auto code was released inside the modal', () => {
      confirmNew();
      const ref = modalRef({ saved: false });
      c().openDetails();
      c().releaseAutoCode();
      ref.onHidden.next();
      expect(c().lastCode).toBe('');
    });
  });

  describe('toggleActive', () => {
    it('does nothing for a disabled control or in inquiry mode', () => {
      init();
      c().toggleActive();
      confirmNew();
      component.isInquiryMode = true;
      c().toggleActive();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('deactivates on confirm', () => {
      confirmNew();
      const ref = modalRef({ confirmed: true });
      c().toggleActive();
      const [type, options] = modalService.show.calls.mostRecent().args;
      expect(type).toBe(SmarTrackActiveModalComponent);
      expect(options.initialState).toEqual({ activate: false });
      ref.onHidden.next();
      expect(b('Active').value).toBeFalse();
      expect(b('Active').dirty).toBeTrue();
    });

    it('leaves Active unchanged on cancel', () => {
      confirmNew();
      const ref = modalRef(null);
      c().toggleActive();
      ref.onHidden.next();
      expect(b('Active').value).toBeTrue();
    });

    it('tolerates a form without Active', () => {
      confirmNew();
      component.theForm = new UntypedFormGroup({});
      c().toggleActive();
      expect(modalService.show).not.toHaveBeenCalled();
    });
  });

  describe('settings and summary panels', () => {
    it('openSettings requires a confirmed header and opens once', () => {
      init();
      c().openSettings();
      expect(c().settingsOpen()).toBeFalse();
      confirmNew();
      authenticationService.getSideBarState.and.returnValue(true);
      c().openSettings();
      c().openSettings();
      expect(c().settingsOpen()).toBeTrue();
      expect(authenticationService.setSideBarState).not.toHaveBeenCalled();
      expect(sidebarService.setSmarTrackDefinitionSidebarStatus).toHaveBeenCalledTimes(1);
      const details = sidebarService.setSmarTrackDefinitionDetails.calls.mostRecent().args[0];
      expect(details.view).toBe('settings');
      expect(details.settings.referenceDateRequired).toBeTrue();
    });

    it('toggleSettings opens and closes', () => {
      confirmNew();
      c().toggleSettings();
      expect(c().settingsOpen()).toBeTrue();
      expect(authenticationService.setSideBarState).toHaveBeenCalledWith(true, false);
      c().toggleSettings();
      expect(c().settingsOpen()).toBeFalse();
      expect(sidebarService.setSmarTrackDefinitionDetails).toHaveBeenCalledWith(null);
    });

    it('toggleSummary opens, switches from settings and closes', () => {
      confirmNew();
      c().toggleSummary();
      expect(c().summaryOpen()).toBeTrue();
      c().toggleSummary();
      expect(c().summaryOpen()).toBeFalse();
      c().openSettings();
      c().toggleSummary();
      expect(c().settingsOpen()).toBeFalse();
      expect(c().summaryOpen()).toBeTrue();
      expect(sidebarService.setSmarTrackDefinitionDetails.calls.mostRecent().args[0].view).toBe('rule');
    });

    describe('closing Settings while it has errors', () => {
      beforeEach(() => {
        confirmNew('Count');
        c().openSettings();
        expect(c().settingsInvalid).toBeTrue();
      });

      it('closes when the errors are not yet showing', () => {
        c().closeSettingsPanel();
        expect(c().settingsOpen()).toBeFalse();
      });

      it('stays open and reveals the first invalid field once errors are showing', () => {
        component.submittedInvalid = true;
        const tick = c().settingsRevealTick;
        c().closeSettingsPanel();
        expect(c().settingsOpen()).toBeTrue();
        expect(c().settingsRevealTick).toBe(tick + 1);
        expect(sidebarService.setSmarTrackDefinitionDetails).not.toHaveBeenCalledWith(null);
      });

      it('stays open for a format error such as a backslash in Notes, even before any save', () => {
        b('Notes').setValue('\\');
        expect(component.submittedInvalid).toBeFalse();
        c().closeSettingsPanel();
        expect(c().settingsOpen()).toBeTrue();
      });

      it('tells the service when an error is showing, so Favorites/Notifications are blocked too', () => {
        expect(sidebarService.setSmarTrackDefinitionCloseBlocked.calls.mostRecent().args[0]).toBeFalse();
        b('Notes').setValue('\\');
        expect(sidebarService.setSmarTrackDefinitionCloseBlocked.calls.mostRecent().args[0]).toBeTrue();
        b('Notes').setValue('ok');
        expect(sidebarService.setSmarTrackDefinitionCloseBlocked.calls.mostRecent().args[0]).toBeFalse();
        b('Notes').setValue('\\');
        c().hideSidebar();
        expect(sidebarService.setSmarTrackDefinitionCloseBlocked.calls.mostRecent().args[0]).toBeFalse();
      });

      it('blocks the toggle, the sidebar close action and the switch to Summary', () => {
        component.submittedInvalid = true;
        c().toggleSettings();
        expect(c().settingsOpen()).toBeTrue();
        sidebarAction$.next({ type: 'close' });
        expect(c().settingsOpen()).toBeTrue();
        c().toggleSummary();
        expect(c().settingsOpen()).toBeTrue();
        expect(c().summaryOpen()).toBeFalse();
      });

      it('closes once the settings are valid again', () => {
        component.submittedInvalid = true;
        b('ReferenceDateVar').setValue(term(1));
        c().closeSettingsPanel();
        expect(c().settingsOpen()).toBeFalse();
      });
    });

    it('settingsDetails reflects DAR and restrictions', () => {
      confirmNew('DaysAtRisk');
      c().restrictions.set([{ IndicatorRestrictions: term(1, 'Unit A') }, null, {}]);
      const details = c().settingsDetails();
      expect(details.settings.referenceDateReadOnly).toBeTrue();
      expect(details.settings.referenceDateRequired).toBeFalse();
      expect(details.settings.restrictions).toEqual(['Unit A', '', '']);
      expect(details.settings.showDisplay).toBeTrue();
    });

    it('summaryDetails labels the monitor level', () => {
      confirmNew('Count');
      expect(c().summaryDetails().fieldPrefix).toBe('');
      c().onMonitorChange(SmarTrackMonitorType.MonitorRegistrants);
      expect(c().summaryDetails().fieldPrefix).toBe('Registrant');
      c().onMonitorChange(SmarTrackMonitorType.MonitorModule);
      expect(c().summaryDetails().fieldPrefix).toBe('Module');
      b('TargetTable').setValue(term(4, 'Falls module'));
      expect(c().summaryDetails().fieldPrefix).toBe('Falls module');
      b('TargetTable').setValue({ OID: 4 });
      expect(c().summaryDetails().fieldPrefix).toBe('');
    });

    it('summaryDetails summarises a Rate', () => {
      confirmNew('Rate');
      b('TargetValue').setValue('');
      b('Factor').setValue('');
      b('DecimalPlc').setValue('');
      let summary = c().summaryDetails();
      expect(summary.view).toBe('summary');
      expect(summary.sections[0].lines).toEqual([]);
      expect(summary.sections[2].lines).toEqual(['— per — cases · — decimal places']);
      c().numeratorRows.push(c().newGridRow('+', term(1, 'A')));
      c().numeratorRows.push(c().newGridRow('-', term(2, 'B')));
      c().numeratorRows.push(c().newGridRow('+', null));
      c().numeratorRows.at(1).get('op').setValue('');
      c().denominatorRows.push(c().newGridRow('+', { OID: 3 }));
      b('TargetValue').setValue('5');
      b('Factor').setValue('100');
      b('DecimalPlc').setValue('1');
      summary = c().summaryDetails();
      expect(summary.sections[0].lines).toEqual(['+ A', '+ B']);
      expect(summary.sections[1].lines).toEqual(['+ ']);
      c().numeratorRows.at(0).get('op').setValue('-');
      expect(c().summaryDetails().sections[0].lines).toEqual(['- A', '+ B']);
      expect(summary.sections[2].lines).toEqual(['5 per 100 cases · 1 decimal place']);
    });

    it('openRestrictions opens Settings only when closed', () => {
      confirmNew();
      c().openRestrictions();
      expect(c().settingsOpen()).toBeTrue();
      c().openRestrictions();
      expect(c().settingsOpen()).toBeTrue();
    });

    it('hideSidebar does nothing when not shown', () => {
      init();
      c().hideSidebar();
      expect(sidebarService.setSmarTrackDefinitionSidebarStatus).not.toHaveBeenCalled();
    });

    it('settingsInvalid reflects enabled invalid settings controls', () => {
      confirmNew('Count');
      expect(c().settingsInvalid).toBeTrue();
      b('ReferenceDateVar').setValue(term(1));
      expect(c().settingsInvalid).toBeFalse();
    });
  });

  describe('onSidebarAction', () => {
    it('ignores actions while the sidebar is hidden', () => {
      confirmNew();
      sidebarAction$.next({ type: 'restrictions' });
      expect(c().settingsOpen()).toBeFalse();
    });

    it('handles every action while shown', () => {
      confirmNew();
      c().toggleSummary();
      sidebarAction$.next({ type: 'displayWhere', value: SmarTrackDisplayWhere.Before });
      expect(c().displayWhere()).toBe(SmarTrackDisplayWhere.Before);
      sidebarAction$.next({ type: 'restrictionsChanged', value: [{ IndicatorRestrictions: term(1) }] });
      expect(c().restrictions().length).toBe(1);
      const builder = { reveal: jasmine.createSpy('reveal') };
      c().conditionBuilder = () => builder;
      sidebarAction$.next({ type: 'navigate', index: 2 });
      expect(builder.reveal).toHaveBeenCalledWith(2);
      c().conditionBuilder = () => undefined;
      sidebarAction$.next({ type: 'navigate', index: 2 });
      sidebarAction$.next({ type: 'unknown' });
      sidebarAction$.next({ type: 'restrictions' });
      expect(c().settingsOpen()).toBeTrue();
      sidebarAction$.next({ type: 'close' });
      expect(c().settingsOpen()).toBeFalse();
      c().toggleSummary();
      sidebarAction$.next({ type: 'close' });
      expect(c().summaryOpen()).toBeFalse();
    });
  });

  describe('save', () => {
    it('onSave ignores null and saves otherwise', () => {
      init();
      spyOn(component, 'saveForm');
      c().onSave(null);
      expect(component.saveForm).not.toHaveBeenCalled();
      c().onSave(true);
      expect(component.saveForm).toHaveBeenCalledWith(true);
    });

    it('does not save in inquiry mode or while a save is in flight', () => {
      init();
      component.isInquiryMode = true;
      component.saveForm();
      component.isInquiryMode = false;
      c().saveInFlight.set(true);
      component.saveForm();
      expect(indicatorService.indicatorDefnNameCheck).not.toHaveBeenCalled();
    });

    it('blocks an unconfirmed invalid header and focuses it', () => {
      init();
      const builder = { revealErrors: jasmine.createSpy('revealErrors') };
      c().conditionBuilder = () => builder;
      component.saveForm();
      expect(c().saveInFlight()).toBeFalse();
      expect(c().processInvalidSave).toHaveBeenCalledWith({ [-1]: 'Header' }, false);
      expect(toastService.genericToast).toHaveBeenCalledWith('Cannot Save Form', 'One or more problems found', 'error');
      expect(builder.revealErrors).toHaveBeenCalled();
      expect(c().focusInvalidField).toBeTrue();
    });

    it('opens the details modal for an invalid confirmed header', () => {
      confirmNew();
      modalRef(null);
      h('Name').setValue('');
      component.saveForm();
      expect(modalService.show.calls.mostRecent().args[0]).toBe(IndicatorDetailsModalComponent);
    });

    it('blocks an invalid body and reveals the invalid settings', () => {
      confirmNew('Count');
      c().onMonitorChange(SmarTrackMonitorType.MonitorRegistrants);
      c().onConditionsChange([condition()]);
      component.saveForm();
      expect(component.submittedInvalid).toBeTrue();
      expect(c().saveInFlight()).toBeFalse();
      expect(c().settingsOpen()).toBeTrue();
      expect(c().settingsRevealTick).toBe(1);
      expect(b('ReferenceDateVar').touched).toBeTrue();
      expect(indicatorService.indicatorDefnSet).not.toHaveBeenCalled();
    });

    it('lets the page take the focus first when the page itself is invalid', () => {
      confirmNew('Count');
      component.saveForm();
      expect(c().settingsOpen()).toBeTrue();
      expect(c().settingsRevealTick).toBe(0);
    });

    it('only refreshes the sidebar when no setting is invalid', () => {
      confirmNew('Rate');
      component.saveForm();
      expect(component.submittedInvalid).toBeTrue();
      expect(b('Numerator').touched).toBeTrue();
      expect(c().settingsOpen()).toBeFalse();
    });

    it('revealSettingsIfInvalid needs a confirmed header', () => {
      init();
      b('DisplaySymbol').enable();
      b('DisplaySymbol').setValue('1');
      c().revealSettingsIfInvalid();
      expect(c().settingsOpen()).toBeFalse();
    });

    it('waits for the condition builder to settle', fakeAsync(() => {
      validCount();
      const builder = {
        settled: jasmine.createSpy('settled').and.returnValue(Promise.resolve(false)),
        revealErrors: jasmine.createSpy('revealErrors'),
      };
      c().conditionBuilder = () => builder;
      component.saveForm();
      flushMicrotasks();
      expect(builder.settled).toHaveBeenCalled();
      expect(builder.revealErrors).toHaveBeenCalled();
      expect(indicatorService.indicatorDefnSet).not.toHaveBeenCalled();
      builder.settled.and.returnValue(Promise.resolve(true));
      component.saveForm();
      flushMicrotasks();
      expect(indicatorService.indicatorDefnSet).toHaveBeenCalled();
      flush();
    }));

    describe('persist', () => {
      it('saves a new Count, offers to process it and finishes', () => {
        validCount();
        indicatorService.indicatorDefnSet.and.returnValue(of({ OID: 42 }));
        indicatorService.indicatorDefnGet.and.returnValue(of({ LockID: 11 }));
        component.saveForm();
        const [payload, confirmed, saveOnly] = indicatorService.indicatorDefnSet.calls.mostRecent().args;
        expect(confirmed).toBeFalse();
        expect(saveOnly).toBe(1);
        expect(payload.TargetTable).toEqual({ OID: 103 });
        const [entry, next] = indicatorAccessLog.open.calls.all().map((call) => call.returnValue);
        expect(indicatorAccessLog.close).toHaveBeenCalledOnceWith(entry, true);
        expect(indicatorAccessLog.attach).toHaveBeenCalledWith(3, next);
        expect(c().oid).toBe(42);
        expect(c().pendingAutoCode).toBe('');
        expect(locationMock.go).toHaveBeenCalledWith('/reporting/indicator-definition/STDF/42?x=1#y');
        expect(component.theData.LockID).toBe(11);
        expect(pending[0].message).toContain('A "Count" indicator has been defined or modified.');
        answer('yes');
        expect(indicatorService.indicatorDefnProcessNow).toHaveBeenCalledWith(42);
        expect(c().afterSuccessfulSave).toHaveBeenCalledWith(true, true, false, null);
        expect(c().saveInFlight()).toBeFalse();
      });

      it('reports a failed processing request', () => {
        validCount();
        indicatorService.indicatorDefnProcessNow.and.returnValue(throwError(() => new Error('x')));
        component.saveForm(true);
        expect(locationMock.go).not.toHaveBeenCalled();
        expect(indicatorService.indicatorDefnSet.calls.mostRecent().args[2]).toBe(0);
        answer('yes');
        expect(toastService.genericToast).toHaveBeenCalledWith(
          'Process indicator',
          'The indicator could not be queued for processing.',
          'error'
        );
      });

      it('finishes without processing on No', () => {
        validCount();
        component.saveForm(true);
        answer('no');
        expect(indicatorService.indicatorDefnProcessNow).not.toHaveBeenCalled();
        expect(c().afterSuccessfulSave).toHaveBeenCalledWith(true, false, false, null);
      });

      it('stops when the server cannot process the save', () => {
        validCount();
        indicatorService.indicatorDefnSet.and.returnValue(of({ CannotBeProcessed: true, ConfirmationMessage: 'Nope' }));
        component.saveForm();
        expect(toastService.genericToast).toHaveBeenCalledWith(
          'Changes could not be saved',
          'Your changes are still on the form.',
          'error'
        );
        expect(pending[0].title).toBe('Indicator Definition');
        expect(pending[0].message).toBe('Nope');
        answer('ok');
        indicatorService.indicatorDefnSet.and.returnValue(of({ CannotBeProcessed: true }));
        component.saveForm();
        expect(pending.length).toBe(0);
        expect(c().saveInFlight()).toBeFalse();
      });

      it('re-posts confirmed when confirmation is needed without a message', () => {
        validCount();
        indicatorService.indicatorDefnSet.and.returnValues(of({ NeedsConfirmation: true }), of({ OID: 42 }));
        component.saveForm(true);
        expect(indicatorService.indicatorDefnSet.calls.mostRecent().args[1]).toBeTrue();
      });

      it('asks OK / Cancel before re-posting', () => {
        validCount();
        indicatorService.indicatorDefnSet.and.returnValues(
          of({ NeedsConfirmation: true, ConfirmationMessage: 'Sure?' }),
          of({ NeedsConfirmation: true, ConfirmationMessage: 'Sure?' }),
          of({ OID: 42 })
        );
        component.saveForm(true);
        expect(pending[0].buttons.map((x) => x.value)).toEqual(['cancel', 'ok']);
        answer('cancel');
        expect(indicatorService.indicatorDefnSet).toHaveBeenCalledTimes(1);
        component.saveForm(true);
        answer('ok');
        expect(indicatorService.indicatorDefnSet).toHaveBeenCalledTimes(3);
        expect(indicatorService.indicatorDefnSet.calls.mostRecent().args[1]).toBeTrue();
      });

      it('reports a refused save', () => {
        validCount();
        indicatorService.indicatorDefnSet.and.returnValue(of(null));
        component.saveForm();
        expect(toastService.genericToast).toHaveBeenCalledWith(
          'Changes could not be saved',
          'The server refused the save. Your changes are still on the form — try again.',
          'error'
        );
        indicatorService.indicatorDefnSet.and.returnValue(of({ OID: 0 }));
        component.saveForm();
        expect(c().saveInFlight()).toBeFalse();
      });

      it('reports a failed save', () => {
        validCount();
        indicatorService.indicatorDefnSet.and.returnValue(throwError(() => new Error('x')));
        component.saveForm();
        expect(toastService.genericToast).toHaveBeenCalledWith(
          'Changes could not be saved',
          'Your changes are still on the form — try again.',
          'error'
        );
        expect(c().saveInFlight()).toBeFalse();
      });
    });

    describe('afterSave', () => {
      it('modifies a saved record without re-taking the lock, and starts a new access session', () => {
        validCount();
        c().oid = 42;
        c().isNewRecord = false;
        c().saveChange = { significant: false, activeChanged: false };
        c().afterSave({ OID: 42 }, { TypeOfRule: SmarTrackRuleType.Count }, false);
        const [entry, next] = indicatorAccessLog.open.calls.all().map((call) => call.returnValue);
        expect(indicatorAccessLog.close).toHaveBeenCalledOnceWith(entry, true);
        expect(indicatorAccessLog.attach).toHaveBeenCalledWith(3, next);
        expect(indicatorService.indicatorDefnGet).not.toHaveBeenCalled();
        expect(c().savedName()).toBe('');
        expect(c().afterSuccessfulSave).toHaveBeenCalled();
      });

      it('ends the access session on Save & close without opening another', () => {
        validCount();
        c().afterSave({ OID: 42 }, { TypeOfRule: SmarTrackRuleType.Rate, Name: 'R' }, true);
        expect(indicatorAccessLog.close).toHaveBeenCalledOnceWith(indicatorAccessLog.open.calls.first().returnValue, true);
        expect(indicatorAccessLog.open).toHaveBeenCalledTimes(1);
        expect(indicatorAccessLog.attach).toHaveBeenCalledWith(3, null);
        expect(c().savedName()).toBe('R');
      });
    });

    describe('acquireLockAfterFirstSave', () => {
      beforeEach(() => {
        init();
        c().oid = 42;
      });

      it('ignores a Get without a lock, or a failed Get', () => {
        indicatorService.indicatorDefnGet.and.returnValue(of(null));
        c().acquireLockAfterFirstSave();
        indicatorService.indicatorDefnGet.and.returnValue(throwError(() => new Error('x')));
        c().acquireLockAfterFirstSave();
        expect(component.theData.LockID).toBeUndefined();
        expect(lockingService.removeLock).not.toHaveBeenCalled();
      });

      it('releases a lock granted after the page was cleaned up or moved on', () => {
        const get$ = new Subject<any>();
        indicatorService.indicatorDefnGet.and.returnValue(get$);
        c().acquireLockAfterFirstSave();
        component.pageCleanup = true;
        get$.next({ LockID: 4 });
        expect(lockingService.removeLock).toHaveBeenCalledWith(4);
        component.pageCleanup = false;
        const other$ = new Subject<any>();
        indicatorService.indicatorDefnGet.and.returnValue(other$);
        c().acquireLockAfterFirstSave();
        c().oid = 43;
        other$.next({ LockID: 5 });
        expect(lockingService.removeLock).toHaveBeenCalledWith(5);
      });
    });

    describe('readSaveChange / promptProcessNow', () => {
      beforeEach(() => confirmNew('Count'));

      it('treats a new record as significant', () => {
        expect(c().readSaveChange()).toEqual({ significant: true, activeChanged: false });
      });

      it('detects significant and Active-only edits of a saved record', () => {
        c().oid = 4;
        component.theForm.markAsPristine();
        expect(c().readSaveChange()).toEqual({ significant: false, activeChanged: false });
        b('Active').markAsDirty();
        expect(c().readSaveChange()).toEqual({ significant: false, activeChanged: true });
        b('Notes').markAsDirty();
        expect(c().readSaveChange()).toEqual({ significant: true, activeChanged: true });
      });

      it('offers nothing for insignificant, inactive or non-processable saves', () => {
        const done = jasmine.createSpy('done');
        c().saveChange = { significant: false, activeChanged: false };
        c().promptProcessNow({ TypeOfRule: SmarTrackRuleType.Count, Active: true }, done);
        c().saveChange = { significant: false, activeChanged: true };
        c().promptProcessNow({ TypeOfRule: SmarTrackRuleType.Count, Active: false }, done);
        c().saveChange = { significant: true, activeChanged: false };
        c().promptProcessNow({ TypeOfRule: SmarTrackRuleType.Rate }, done);
        expect(done).toHaveBeenCalledTimes(3);
        expect(pending.length).toBe(0);
        c().saveChange = { significant: false, activeChanged: true };
        c().promptProcessNow({ TypeOfRule: SmarTrackRuleType.Sum, Active: true }, done);
        expect(pending[0].message).toContain('"Sum"');
      });
    });

    describe('rewriteURL', () => {
      it('does nothing without path segments', () => {
        init();
        routerMock.url = '/';
        c().rewriteURL();
        expect(locationMock.go).not.toHaveBeenCalled();
      });
    });
  });

  describe('buildPayload', () => {
    it('builds a Count payload per monitor', () => {
      validCount();
      h('Title').setValue('Ttl');
      b('DisplaySymbol').setValue('%');
      b('DisplaySymbolWhere').setValue(null);
      c().restrictions.set([{ IndicatorRestrictions: term(7) }, null]);
      let payload: SmarTrackRules = component.buildPayload();
      expect(payload).toEqual(
        jasmine.objectContaining({
          OID: 0,
          LockID: 0,
          LockMessage: '',
          TypeOfRule: SmarTrackRuleType.Count,
          Name: 'Falls',
          Code: 'IND-1',
          IndicatorIdentifier: 'Ttl',
          ChartType: null,
          TargetDirection: SPCGoodDirection.Neutral,
          SumVariable: null,
          ReferenceDateVar: term(30),
          MonitorType: SmarTrackMonitorType.MonitorRegistrants,
          TargetTable: { OID: 103 },
          DisplaySymbol: '%',
          DisplaySymbolWhere: SmarTrackDisplayWhere.After,
          Active: true,
        })
      );
      expect(payload.IndicatorRestrictions).toEqual([{ IndicatorRestrictions: term(7) }, { IndicatorRestrictions: null }]);
      expect(payload.QualifyingConditions.length).toBe(1);
      c().onMonitorChange(SmarTrackMonitorType.MonitorEncounters);
      expect(component.buildPayload().TargetTable).toEqual({ OID: 116 });
      c().onMonitorChange(SmarTrackMonitorType.MonitorModule);
      b('TargetTable').setValue(term(12));
      b('DisplaySymbol').setValue(null);
      payload = component.buildPayload();
      expect(payload.TargetTable).toEqual(term(12));
      expect(payload.DisplaySymbol).toBe('');
      expect('DisplaySymbolWhere' in payload).toBeFalse();
    });

    it('builds a Rate payload from the grids, without Active or conditions', () => {
      confirmNew('Rate');
      c().oid = 5;
      component.theData = { ...component.theData, LockID: 3 };
      c().numeratorRows.push(c().newGridRow('+', term(1)));
      c().numeratorRows.push(c().newGridRow('-', term(2)));
      c().numeratorRows.push(c().newGridRow('+', null));
      c().numeratorRows.at(0).get('op').setValue(null);
      c().denominatorRows.push(c().newGridRow('+', term(3)));
      c().denominatorRows.push(c().newGridRow(' ', term(4)));
      b('TargetValue').setValue(null);
      b('Factor').setValue(null);
      b('DecimalPlc').setValue(null);
      const payload = component.buildPayload();
      expect(payload.LockID).toBe(3);
      expect(payload.Numerator).toEqual(term(1));
      expect(payload.NumeratorOtherVars).toEqual([{ NumeratorOtherVars: term(2), OperatorForNumOth: '-' }]);
      expect(payload.Denominator).toEqual(term(3));
      expect(payload.DenominatorOtherVars).toEqual([{ DenominatorOtherVars: term(4), OperatorForDenOth: '+' }]);
      expect(payload.TargetValue).toBe('');
      expect(payload.Factor).toBe('');
      expect(payload.DecimalPlc).toBe('');
      expect(payload.QualifyingConditions).toEqual([]);
      expect('Active' in payload).toBeFalse();
    });

    it('sends row 1 as the primary term without its +/-, as legacy does', () => {
      confirmNew('Rate');
      c().numeratorRows.push(c().newGridRow('-', term(1)));
      c().numeratorRows.push(c().newGridRow('+', term(2)));
      c().denominatorRows.push(c().newGridRow('-', term(3)));
      const payload = component.buildPayload();
      expect(payload.Numerator).toEqual(term(1));
      expect(payload.NumeratorOtherVars).toEqual([{ NumeratorOtherVars: term(2), OperatorForNumOth: '+' }]);
      expect(payload.Denominator).toEqual(term(3));
      expect(payload.DenominatorOtherVars).toEqual([]);
    });

    it('handles an empty Rate grid, a missing lock and null header values', () => {
      confirmNew('Rate');
      c().oid = 5;
      component.theData = null;
      c().headerForm.patchValue({ Name: null, Code: null, Title: null });
      const payload = component.buildPayload();
      expect(payload.LockID).toBe(0);
      expect(payload.Name).toBe('');
      expect(payload.Code).toBe('');
      expect(payload.IndicatorIdentifier).toBe('');
      expect(payload.Numerator).toBeNull();
      expect(payload.Denominator).toBeNull();
      component.theData = { OID: 5 };
      expect(component.buildPayload().LockID).toBe(0);
    });

    [SmarTrackRuleType.Count, SmarTrackRuleType.Sum, SmarTrackRuleType.DaysAtRisk, SmarTrackRuleType.Rate].forEach((type) => {
      it(`sends Notes as Note for a ${type} indicator`, () => {
        confirmNew(type);
        b('Notes').setValue('Line one\nLine two');
        expect(component.buildPayload().Note).toBe('Line one\nLine two');
        b('Notes').setValue(null);
        expect(component.buildPayload().Note).toBe('');
      });
    });

    it('sends the edited Notes over the loaded Note', () => {
      confirmNew('Count');
      c().applyRecord({ TypeOfRule: SmarTrackRuleType.Count, Note: 'Saved' }, false);
      b('Notes').setValue('Edited');
      expect(component.buildPayload().Note).toBe('Edited');
      b('Notes').setValue('');
      expect(component.buildPayload().Note).toBe('');
    });
  });

  describe('delete', () => {
    beforeEach(() => {
      indicatorService.indicatorDefnGet.and.returnValue(
        of({ OID: 42, TypeOfRule: SmarTrackRuleType.Count, Name: 'Loaded', LockID: 8 })
      );
      init('42');
    });

    it('canDelete only for a saved, editable, idle record', () => {
      expect(c().canDelete).toBeTrue();
      c().saveInFlight.set(true);
      expect(c().canDelete).toBeFalse();
      c().saveInFlight.set(false);
      component.isInquiryMode = true;
      expect(c().canDelete).toBeFalse();
      c().onDelete();
      expect(indicatorService.indicatorDefnDelete).not.toHaveBeenCalled();
    });

    it('deletes and closes', () => {
      indicatorService.indicatorDefnDelete.and.returnValue(of(null));
      c().onDelete();
      expect(indicatorService.indicatorDefnDelete).toHaveBeenCalledWith(42, false);
      expect(indicatorAccessLog.close).toHaveBeenCalledWith(indicatorAccessLog.open.calls.first().returnValue, true);
      expect(toastService.genericToast).toHaveBeenCalledWith('Indicator deleted', '', 'success');
      expect(lockingService.removeLock).toHaveBeenCalledWith(8);
      expect(routerMock.navigate).toHaveBeenCalledWith(['reporting/indicator-definition/STDF']);
    });

    it('shows the server message before closing', () => {
      indicatorService.indicatorDefnDelete.and.returnValue(of({ OID: 42, ConfirmationMessage: 'Rates removed too' }));
      c().onDelete();
      expect(pending[0].message).toBe('Rates removed too');
      expect(toastService.genericToast).not.toHaveBeenCalled();
      answer('ok');
      expect(toastService.genericToast).toHaveBeenCalledWith('Indicator deleted', '', 'success');
    });

    it('stops when the server cannot delete', () => {
      indicatorService.indicatorDefnDelete.and.returnValue(of({ CannotBeProcessed: true, ConfirmationMessage: 'In use' }));
      c().onDelete();
      expect(pending[0].message).toBe('In use');
      answer('ok');
      indicatorService.indicatorDefnDelete.and.returnValue(of({ CannotBeProcessed: true }));
      c().onDelete();
      expect(pending.length).toBe(0);
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });

    it('confirms before re-posting, with the server or default message', () => {
      indicatorService.indicatorDefnDelete.and.returnValues(
        of({ NeedsConfirmation: true, ConfirmationMessage: 'Delete it?' }),
        of({ NeedsConfirmation: true }),
        of({ OID: 42 })
      );
      c().onDelete();
      expect(pending[0].message).toBe('Delete it?');
      answer('no');
      expect(indicatorService.indicatorDefnDelete).toHaveBeenCalledTimes(1);
      c().onDelete();
      expect(pending[0].message).toBe('Delete this indicator and all of its summary data?');
      answer('yes');
      expect(indicatorService.indicatorDefnDelete).toHaveBeenCalledWith(42, true);
      expect(routerMock.navigate).toHaveBeenCalled();
    });

    it('confirms a Rate on the client before deleting, and deletes on Yes', () => {
      c().ruleType.set(SmarTrackRuleType.Rate);
      indicatorService.indicatorDefnDelete.and.returnValue(of(null));
      c().onDelete();
      expect(pending[0].message).toBe('Are you sure you want to delete this Rate indicator?');
      expect(indicatorService.indicatorDefnDelete).not.toHaveBeenCalled();
      answer('yes');
      expect(indicatorService.indicatorDefnDelete).toHaveBeenCalledOnceWith(42, false);
      expect(routerMock.navigate).toHaveBeenCalledWith(['reporting/indicator-definition/STDF']);
    });

    it('keeps a Rate when the user says No', () => {
      c().ruleType.set(SmarTrackRuleType.Rate);
      c().onDelete();
      answer('no');
      expect(indicatorService.indicatorDefnDelete).not.toHaveBeenCalled();
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });

    it('reports a failed delete', () => {
      indicatorService.indicatorDefnDelete.and.returnValue(throwError(() => new Error('x')));
      c().onDelete();
      expect(toastService.genericToast).toHaveBeenCalledWith('Indicator could not be deleted', 'Try again.', 'error');
      expect(c().saveInFlight()).toBeFalse();
    });

    it('closes without a lock id when theData is gone', () => {
      component.theData = null;
      c().afterDelete('');
      expect(lockingService.removeLock).not.toHaveBeenCalled();
    });
  });

  describe('cancel and messages', () => {
    it('onCancel runs the base cancel', () => {
      init();
      c().onCancel();
      expect(c().cancelForm).toHaveBeenCalledWith(component.theForm, component.theData, jasmine.anything());
    });

    it('askYesNo can default to Yes', () => {
      init();
      let result: boolean;
      c().askYesNo('Q?', false).subscribe((v: boolean) => (result = v));
      expect(pending[0].buttons.map((x) => x.buttonType)).toEqual(['primary', 'secondary']);
      expect(pending[0].message).toBe('Q?');
      answer('yes');
      expect(result).toBeTrue();
    });
  });

  describe('pill state', () => {
    it('getDataToStore captures the editor state', () => {
      confirmNew('Count');
      b('Notes').markAsTouched();
      b('Notes').markAsDirty();
      c().onConditionsChange([condition()]);
      const data = c().getDataToStore();
      expect(data).toEqual(
        jasmine.objectContaining({
          ruleType: SmarTrackRuleType.Count,
          oid: 0,
          isNewRecord: true,
          headerConfirmed: true,
          pendingAutoCode: 'IND-1',
          lastName: 'Falls',
          lastCode: 'IND-1',
          copied: false,
          settingsTouched: ['Notes'],
          settingsDirty: ['Notes'],
          readOnly: false,
        })
      );
      expect(data.formValue.Header.Name).toBe('Falls');
      expect(data.conditions.length).toBe(1);
    });

    it('getDataToStore tolerates a missing form', () => {
      init();
      const form = component.theForm;
      component.theForm = null;
      const data = c().getDataToStore();
      expect(data.formValue).toBeUndefined();
      expect(data.settingsTouched).toEqual([]);
      component.theForm = form;
    });

    describe('assignDataFromStorage', () => {
      beforeEach(() => init());

      it('ignores empty storage', () => {
        c().assignDataFromStorage(null);
        expect(c().oid).toBe(0);
      });

      it('restores a saved, locked Sum pill', fakeAsync(() => {
        c().assignDataFromStorage({
          ruleType: SmarTrackRuleType.Sum,
          oid: 42,
          isNewRecord: false,
          DataLockID: 6,
          pendingAutoCode: '',
          lastName: 'Falls',
          lastCode: 'K',
          lastTitle: 'T',
          codeServerError: 'c',
          titleServerError: 't',
          baseRecord: { Name: 'Falls' },
          headerConfirmed: true,
          copied: true,
          settingsOpen: true,
          summaryOpen: true,
          formValue: {
            Header: { Name: 'Falls', Code: 'K', Title: 'T' },
            Body: {
              MonitorType: SmarTrackMonitorType.MonitorModule,
              DisplaySymbolWhere: SmarTrackDisplayWhere.Before,
              Numerator: [{ op: '', term: term(1) }],
              Denominator: [{ op: '-', term: term(2) }],
              SumVariable: term(3, 'Employee Health hours'),
              Notes: 'n',
            },
          },
          conditions: [condition()],
          restrictions: [{ IndicatorRestrictions: term(4) }],
          settingsTouched: ['Notes', 'Bogus'],
          settingsDirty: ['Notes', 'Bogus'],
        });
        expect(c().ruleType()).toBe(SmarTrackRuleType.Sum);
        expect(c().oid).toBe(42);
        expect(c().isNewRecord).toBeFalse();
        expect(component.theData.LockID).toBe(6);
        expect(c().savedName()).toBe('Falls');
        expect(c().monitor()).toBe(SmarTrackMonitorType.MonitorModule);
        expect(c().displayWhere()).toBe(SmarTrackDisplayWhere.Before);
        expect(c().numeratorRows.at(0).value).toEqual({ op: '+', term: term(1) });
        expect(c().denominatorRows.length).toBe(1);
        expect(b('Notes').value).toBe('n');
        expect(b('Notes').touched).toBeTrue();
        expect(b('Notes').dirty).toBeTrue();
        expect(c().defaultFunctionFilter()).toBe(DictFilter.SmarTrackDefnEmpHealthFunctions);
        expect(c().headerConfirmed()).toBeTrue();
        expect(c().headerSubmitted).toBeTrue();
        expect(c().copied()).toBeTrue();
        expect(c().settingsOpen()).toBeTrue();
        expect(c().summaryOpen()).toBeFalse();
        expect(c().committedHeader()).toEqual({ Name: 'Falls', Code: 'K', Title: 'T' });
        expect(c().patching).toBeTrue();
        tick();
        expect(c().patching).toBeFalse();
      }));

      it('applies defaults for a sparse or invalid entry', fakeAsync(() => {
        c().assignDataFromStorage({ ruleType: SmarTrackRuleType.Worklist, oid: 1.5, pendingAutoCode: 5, summaryOpen: true });
        expect(c().ruleType()).toBe(SmarTrackRuleType.Count);
        expect(c().oid).toBe(0);
        expect(c().isNewRecord).toBeTrue();
        expect(component.theData.LockID).toBe(0);
        expect(c().pendingAutoCode).toBe('');
        expect(c().lastName).toBe('');
        expect(c().monitor()).toBeNull();
        expect(c().displayWhere()).toBe(SmarTrackDisplayWhere.After);
        expect(c().conditions()).toEqual([]);
        expect(c().restrictions()).toEqual([]);
        expect(c().headerConfirmed()).toBeFalse();
        expect(c().settingsOpen()).toBeFalse();
        expect(c().summaryOpen()).toBeTrue();
        tick();
      }));

      it('restores a read-only saved pill without a lock and without a base record', fakeAsync(() => {
        c().assignDataFromStorage({ oid: 42, isNewRecord: false, readOnly: true, DataLockID: 6, formValue: { Body: {} } });
        expect(component.isInquiryMode).toBeTrue();
        expect(component.theData.LockID).toBe(0);
        expect(c().savedName()).toBe('');
        tick();
      }));

      it('restores a saved pill without a stored lock id', fakeAsync(() => {
        c().assignDataFromStorage({ oid: 42, isNewRecord: false, settingsOpen: true });
        expect(component.theData.LockID).toBe(0);
        expect(c().settingsOpen()).toBeFalse();
        tick();
      }));

      it('keeps the Name / Code / Title errors of an unconfirmed header', fakeAsync(() => {
        c().assignDataFromStorage({
          formValue: { Header: { Name: 'Falls', Code: 'K', Title: 'T' }, Body: {} },
          duplicateName: 'Falls',
          codeServerError: 'Code taken',
          titleServerError: 'Title taken',
          headerSubmitted: true,
          headerTouched: ['Name', 'Code', 'Title', 'Bogus'],
        });
        expect(c().headerConfirmed()).toBeFalse();
        expect(c().headerSubmitted).toBeTrue();
        expect(h('Name').touched).toBeTrue();
        expect(h('Code').touched).toBeTrue();
        expect(h('Title').touched).toBeTrue();
        expect(c().headerError('Name', 'Indicator name')).toBeTruthy();
        expect(c().headerError('Code', 'Code')).toBeTruthy();
        expect(c().headerError('Title', 'Title')).toBeTruthy();
        tick();
      }));

      it('drops a stored duplicate-name flag that no longer matches the restored Name', fakeAsync(() => {
        c().assignDataFromStorage({
          formValue: { Header: { Name: 'Falls 2', Code: 'K' }, Body: {} },
          duplicateName: 'Falls',
          headerTouched: ['Name'],
        });
        expect(c().duplicateName).toBe('');
        expect(c().headerError('Name', 'Indicator name')).toBe('');
        tick();
      }));

      it('keeps a required header error after a failed Confirm', fakeAsync(() => {
        c().assignDataFromStorage({ formValue: { Header: { Name: '', Code: '' }, Body: {} }, headerSubmitted: true });
        expect(c().headerError('Name', 'Indicator name')).toBeTruthy();
        expect(c().headerError('Code', 'Code')).toBeTruthy();
        tick();
      }));
    });

    it('getDataToStore captures the header error state', () => {
      init();
      c().headerSubmitted = true;
      c().duplicateName = 'Falls';
      h('Code').markAsTouched();
      const data = c().getDataToStore();
      expect(data.headerSubmitted).toBeTrue();
      expect(data.duplicateName).toBe('Falls');
      expect(data.headerTouched).toEqual(['Code']);
    });
  });
});
