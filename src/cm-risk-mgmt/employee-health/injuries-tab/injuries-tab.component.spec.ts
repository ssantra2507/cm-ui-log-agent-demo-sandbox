import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, ViewContainerRef } from '@angular/core';
import { By } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { FormBuilder, ReactiveFormsModule, UntypedFormArray } from '@angular/forms';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService as ApiCoreService, HomeService, RiskService, EmployeeService, NeonatalService, QMService } from 'projects/cm-midas-api';
import { DictionaryService as ApiDictionaryService } from 'projects/cm-midas-api/api/dictionary.service';
import { AuthenticationService, CoreService, EmployeeHealthService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { EhExpandableGridComponent } from '../expandable-grid/eh-expandable-grid.component';
import { InjuriesTabComponent } from './injuries-tab.component';

describe('InjuriesTabComponent', () => {
  let component: InjuriesTabComponent;
  let fixture: ComponentFixture<InjuriesTabComponent>;
  let fb: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        InjuriesTabComponent,
        ReactiveFormsModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        FormBuilder,
        HomeService,
        CoreService,
        ApiCoreService,
        AuthService,
        AuthenticationService,
        CMValidators,
        RiskService,
        EmployeeService,
        EmployeeHealthService,
        // LockingService (injected via DictionaryService -> AuthenticationService -> OpenitemsService)
        // needs QMService and NeonatalService alongside CoreService.
        QMService,
        NeonatalService,
        { provide: ApiDictionaryService, useValue: {} },
        // The Injuries detail panel projects cm-comment, which injects ActivatedRoute.
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map() } } },
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(InjuriesTabComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = new FormBuilder();
    component.theForm = fb.group({
      Injuries: fb.array([]),
    });
    component.isInquiry = false;
  });

  afterEach(() => {
    httpMock?.match(() => true);
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    // the tri-state Witness/Manager-Notified/Needed-to-leave/Medical-treatment selects share this option list
    it('should expose the YES/NO/UNKNOWN tri-state options for the injury detail selects', () => {
      expect(component.triStateOptions).toEqual(['YES', 'NO', 'UNKNOWN']);
    });
  });

  // verifies injuryRowBuilder (bound row-factory passed into the expandable grid) produces a fresh
  // Injuries row with the 2 legacy detail fields + the 8 former "More"-popup fields
  describe('injuryRowBuilder', () => {
    it('should build a fresh Injuries row group with the full detail-field shape', () => {
      const row = component.injuryRowBuilder();

      expect(row.get('Event')).toBeTruthy();
      expect(row.get('AnatomicSite')).toBeTruthy();
      expect(row.get('EventLocation')).toBeTruthy();
      expect(row.get('WitnesstoEvent')).toBeTruthy();
      expect(row.get('ManagerNotified')).toBeTruthy();
      expect(row.get('ManagerName')).toBeTruthy();
      expect(row.get('NeededToLeaveWork')).toBeTruthy();
      expect(row.get('MedicalTreatmentNecessary')).toBeTruthy();
      expect(row.get('Location')).toBeTruthy();
      expect(row.get('EventNo')).toBeTruthy();
    });

    it('should build a new, independent group instance on each call', () => {
      const first = component.injuryRowBuilder();
      const second = component.injuryRowBuilder();

      expect(first).not.toBe(second);
    });

    it('should default the tri-state fields to empty string (unselected)', () => {
      const row = component.injuryRowBuilder();

      expect(row.get('WitnesstoEvent').value).toEqual('');
      expect(row.get('ManagerNotified').value).toEqual('');
      expect(row.get('NeededToLeaveWork').value).toEqual('');
      expect(row.get('MedicalTreatmentNecessary').value).toEqual('');
    });
  });

  // verifies setTriState, the one-way-bound write-back for cm-staticdropdown (not a
  // ControlValueAccessor). The read-only guards are the AB#1707171 contract: a disabled control or an
  // inquiry-mode form must never be mutated by a stray dropdown event.
  describe('setTriState', () => {
    /** cm-staticdropdown emits the selection as CustomEvent.detail. */
    const selection = (value: string) => ({ detail: value }) as CustomEvent<string>;

    it('should write the selection onto the named row control and mark it dirty/touched', () => {
      const row = component.injuryRowBuilder();

      component.setTriState(selection('YES'), row, 'WitnesstoEvent');

      expect(row.get('WitnesstoEvent').value).toEqual('YES');
      expect(row.get('WitnesstoEvent').dirty).toBeTrue();
      expect(row.get('WitnesstoEvent').touched).toBeTrue();
    });

    it('should treat a detail-less event as a clear (empty string)', () => {
      const row = component.injuryRowBuilder();
      row.get('ManagerNotified').setValue('NO');

      component.setTriState({} as CustomEvent<string>, row, 'ManagerNotified');

      expect(row.get('ManagerNotified').value).toEqual('');
    });

    it('should not re-write or dirty the control when the value is unchanged', () => {
      const row = component.injuryRowBuilder();
      row.get('NeededToLeaveWork').setValue('UNKNOWN');
      row.markAsPristine();

      component.setTriState(selection('UNKNOWN'), row, 'NeededToLeaveWork');

      expect(row.get('NeededToLeaveWork').dirty).toBeFalse();
    });

    it('should refuse to write in inquiry mode', () => {
      const row = component.injuryRowBuilder();
      component.isInquiry = true;

      component.setTriState(selection('YES'), row, 'WitnesstoEvent');

      expect(row.get('WitnesstoEvent').value).toEqual('');
    });

    it('should refuse to write onto a disabled control', () => {
      const row = component.injuryRowBuilder();
      row.get('WitnesstoEvent').disable();

      component.setTriState(selection('YES'), row, 'WitnesstoEvent');

      expect(row.get('WitnesstoEvent').value).toEqual('');
    });

    it('should not throw for an unknown field name or a missing row', () => {
      const row = component.injuryRowBuilder();

      expect(() => component.setTriState(selection('YES'), row, 'NotAField')).not.toThrow();
      expect(() => component.setTriState(selection('YES'), undefined, 'WitnesstoEvent')).not.toThrow();
    });
  });

  // verifies the Event No. generation trigger: it fires off Event Date changing and only while Event No.
  // is still blank (mirrors legacy Injuries.vb:597-604), and the in-flight guard keeps a second change
  // from burning a second server-side counter value.
  describe('onInjuryEventDateChanged', () => {
    let ehService: EmployeeHealthService;

    beforeEach(() => {
      ehService = TestBed.inject(EmployeeHealthService);
    });

    it('should generate the next Event No. when Event Date is set and Event No. is blank', () => {
      spyOn(ehService, 'getIncidentNumber').and.returnValue(of('EH-1001') as any);
      const row = component.injuryRowBuilder();
      row.get('EventDate').setValue('06/01/2025');

      component.onInjuryEventDateChanged(row);

      expect(row.get('EventNo').value).toEqual('EH-1001');
    });

    it('should leave an existing Event No. alone', () => {
      const spy = spyOn(ehService, 'getIncidentNumber').and.returnValue(of('EH-1001') as any);
      const row = component.injuryRowBuilder();
      row.get('EventDate').setValue('06/01/2025');
      row.get('EventNo').setValue('EH-0007');

      component.onInjuryEventDateChanged(row);

      expect(spy).not.toHaveBeenCalled();
      expect(row.get('EventNo').value).toEqual('EH-0007');
    });

    it('should not request a number while Event Date is still blank', () => {
      const spy = spyOn(ehService, 'getIncidentNumber').and.returnValue(of('EH-1001') as any);

      component.onInjuryEventDateChanged(component.injuryRowBuilder());

      expect(spy).not.toHaveBeenCalled();
    });

    it('should not issue a second request while one is still in flight', () => {
      // never emits, so the pending flag stays set for the duration of the test
      const spy = spyOn(ehService, 'getIncidentNumber').and.returnValue(new Subject<string>() as any);
      const first = component.injuryRowBuilder();
      const second = component.injuryRowBuilder();
      first.get('EventDate').setValue('06/01/2025');
      second.get('EventDate').setValue('06/02/2025');

      component.onInjuryEventDateChanged(first);
      component.onInjuryEventDateChanged(second);

      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('should clear the in-flight guard on error so a later change can retry', () => {
      const spy = spyOn(ehService, 'getIncidentNumber').and.returnValue(throwError(() => new Error('boom')) as any);
      const row = component.injuryRowBuilder();
      row.get('EventDate').setValue('06/01/2025');

      component.onInjuryEventDateChanged(row);
      component.onInjuryEventDateChanged(row);

      expect(spy).toHaveBeenCalledTimes(2);
      expect(row.get('EventNo').value).toEqual('');
    });

    it('should not throw when handed no row', () => {
      expect(() => component.onInjuryEventDateChanged(undefined)).not.toThrow();
    });
  });

  // Refactor guard: the field -> dictionary pairing is the contract a tab move must preserve. A
  // template relocated into another tab file that loses or mistypes `dictionary="..."` renders an
  // empty lookup silently, so the pairing is asserted off the rendered DOM rather than assumed.
  describe('dictionary bindings (refactor contract)', () => {
    it('should bind the Injuries fields to their established dictionaries', () => {
      const row = component.injuryRowBuilder();
      (component.theForm.get('Injuries') as UntypedFormArray).push(row);
      fixture.detectChanges();

      const bindings = dictionaryBindings([fixture.nativeElement, ...renderDetailTemplate(row)]);

      expect(bindings.get('Event')).toEqual('EmplEventOccurrence');
      expect(bindings.get('AnatomicSite')).toEqual('WorkAnatomicSite');
      expect(bindings.get('EventLocation')).toEqual('Locations');
      expect(bindings.get('ManagerName')).toEqual('Employees');
      expect(bindings.get('Location')).toEqual('Locations');
    });
  });

  // The tab-consolidation redesign wrapped the Injury grid in the outer "Injury / illness events"
  // section-name layer this tab previously lacked, mirroring medical-tab's sectionExpanded/toggleSection.
  describe('collapsible section', () => {
    it('should default the Injury / illness events section to expanded', () => {
      expect(component.sectionExpanded.injuryIllnessEvents).toBeTrue();
    });

    it('should collapse the section on toggleSection', () => {
      component.toggleSection('injuryIllnessEvents');
      expect(component.sectionExpanded.injuryIllnessEvents).toBeFalse();
    });

    it('should re-expand the section on a second toggleSection', () => {
      component.toggleSection('injuryIllnessEvents');
      component.toggleSection('injuryIllnessEvents');
      expect(component.sectionExpanded.injuryIllnessEvents).toBeTrue();
    });

    it('should render the Injuries grid while the section is expanded', () => {
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('cm-eh-expandable-grid')).not.toBeNull();
    });

    // Mutates before the single detectChanges(): the component uses push change detection, so a
    // post-render mutation trips NG0100 instead of re-rendering.
    it('should remove the Injuries grid while the section is collapsed', () => {
      component.sectionExpanded.injuryIllnessEvents = false;
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('cm-eh-expandable-grid')).toBeNull();
    });

    it('should collapse the section when its header is clicked', () => {
      fixture.detectChanges();

      (fixture.nativeElement.querySelector('.eh-section-header') as HTMLElement).click();

      expect(component.sectionExpanded.injuryIllnessEvents).toBeFalse();
    });

    it('should point the chevron up while expanded', () => {
      fixture.detectChanges();

      expect(chevronName()).toEqual('si-chevron-up');
    });

    it('should point the chevron down while collapsed', () => {
      component.sectionExpanded.injuryIllnessEvents = false;
      fixture.detectChanges();

      expect(chevronName()).toEqual('si-chevron-down');
    });
  });

  /** The `name` the section chevron is currently rendering. `sympl-icon` is an Alloy custom element, so
   *  Angular writes `[name]` as a DOM property rather than an attribute. */
  function chevronName(): string {
    const icon = fixture.nativeElement.querySelector('.eh-section-header sympl-icon') as Element;
    return (icon as unknown as { name?: string }).name ?? icon.getAttribute('name') ?? '';
  }

  /** formControlName -> dictionary for every cm-dictionary under the given roots. */
  function dictionaryBindings(root: Element | Element[]): Map<string, string> {
    const roots = Array.isArray(root) ? root : [root];
    const found = roots.flatMap((node) => Array.from(node.querySelectorAll?.('cm-dictionary') ?? []));
    return new Map(
      found.map((el: Element) => [el.getAttribute('formControlName') ?? '', el.getAttribute('dictionary') ?? ''])
    );
  }

  /** The expandable grid's detail panel only renders once PrimeNG expands a row, which needs a real
   *  Table. Render the projected detail template directly instead — the bindings under test are static
   *  attributes, so an embedded view of the same TemplateRef is equivalent and far less brittle. */
  function renderDetailTemplate(row: unknown): Element[] {
    const grid = fixture.debugElement.query(By.directive(EhExpandableGridComponent));
    const view = grid.injector
      .get(ViewContainerRef)
      .createEmbeddedView(grid.componentInstance.detailTemplate, { $implicit: row });
    view.detectChanges();
    return view.rootNodes.filter((node: Node) => node.nodeType === Node.ELEMENT_NODE) as Element[];
  }
});
