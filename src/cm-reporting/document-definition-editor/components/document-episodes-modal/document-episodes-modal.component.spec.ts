import { Component, input, output } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { ReportSelectionCriteriaComponent } from '../../../report-selection-criteria/report-selection-criteria.component';
import { DocumentEpisodesChoice, DocumentEpisodesModalComponent } from './document-episodes-modal.component';
import { DocumentEpisodesModalTestIds } from './document-episodes-modal.testids';

@Component({ selector: 'cm-report-selection-criteria', template: '' })
class StubCriteriaComponent {
  reportType = input<string>();
  parameters = input<unknown[]>([]);
  functionList = input<unknown[]>([]);
  functionDetails = input<unknown[]>([]);
  hasDocumentSelectionCriteria = input(false);
  initialSnapshot = input<unknown>(null);
  compileAttempted = input(false);
  validityChanged = output<boolean>();
}

describe('DocumentEpisodesModalComponent (legacy LetterEpisodes)', () => {
  let fixture: ComponentFixture<DocumentEpisodesModalComponent>;
  let component: DocumentEpisodesModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let criteria: { isValid: jasmine.Spy; buildPayload: jasmine.Spy };

  const el = (): HTMLElement => fixture.nativeElement;
  const byId = (id: string): HTMLElement | null => el().querySelector(`[data-testid="${id}"]`);

  const create = (): DocumentEpisodesModalComponent => {
    fixture = TestBed.createComponent(DocumentEpisodesModalComponent);
    const comp = fixture.componentInstance;
    comp.functionList = [
      { key: 'F1', text: 'Function 1' },
      { key: 'F2', text: 'Function 2' },
    ] as never;
    // viewChild is replaced because the criteria component is stubbed out.
    (comp as unknown as { criteria: () => unknown }).criteria = () => criteria;
    fixture.detectChanges();
    return comp;
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    criteria = { isValid: jasmine.createSpy('isValid').and.returnValue(true), buildPayload: jasmine.createSpy('buildPayload') };

    await TestBed.configureTestingModule({
      imports: [DocumentEpisodesModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
    })
      .overrideComponent(DocumentEpisodesModalComponent, {
        remove: { imports: [ReportSelectionCriteriaComponent] },
        add: { imports: [StubCriteriaComponent] },
      })
      .compileComponents();
    component = create();
  });

  it('starts with default title, not submitted and valid', () => {
    expect(component.title).toBe('ReporTrack Document');
    expect(component.submitted()).toBeFalse();
    expect(component.invalid()).toBeFalse();
    expect(byId(DocumentEpisodesModalTestIds.error)).toBeNull();
  });

  it('onValidityChanged inverts validity into invalid', () => {
    component.onValidityChanged(false);
    expect(component.invalid()).toBeTrue();
    component.onValidityChanged(true);
    expect(component.invalid()).toBeFalse();
  });

  describe('ok', () => {
    it('submits, flags invalid and does not emit or hide when criteria are invalid', () => {
      criteria.isValid.and.returnValue(false);
      const spy = jasmine.createSpy('confirmed');
      component.confirmed.subscribe(spy);
      component.ok();
      fixture.detectChanges();
      expect(component.submitted()).toBeTrue();
      expect(component.invalid()).toBeTrue();
      expect(spy).not.toHaveBeenCalled();
      expect(modalRef.hide).not.toHaveBeenCalled();
      expect(byId(DocumentEpisodesModalTestIds.error)?.textContent).toContain('Complete the required selections.');
    });

    it('treats a missing criteria component as invalid', () => {
      (component as unknown as { criteria: () => unknown }).criteria = () => undefined;
      component.ok();
      expect(component.invalid()).toBeTrue();
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    it('emits the chosen episodes mapped to ReportChosenPatient with 0 defaults', () => {
      criteria.buildPayload.and.returnValue({
        parameters: [],
        predefined: [],
        documentFunction: 'F2',
        recordSelection: false,
        selectedEpisodes: [{ patientOID: 1, encounterOID: 2, episodeOID: 3 }, { patientOID: 4 }],
      });
      let choice: DocumentEpisodesChoice | undefined;
      component.confirmed.subscribe((c) => (choice = c));
      component.ok();
      expect(choice).toEqual({
        functionCode: 'F2',
        useRecordSelection: false,
        selectedPatients: [
          { PatientOID: 1, EncounterOID: 2, EpisodeOID: 3 },
          { PatientOID: 4, EncounterOID: 0, EpisodeOID: 0 },
        ],
        selectionCriteria: [],
      });
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('marks a non-patient episode with IsNonPatient and NonPatientName (legacy Report_ChosenPatient)', () => {
      criteria.buildPayload.and.returnValue({
        parameters: [],
        predefined: [],
        documentFunction: 'F1',
        recordSelection: false,
        selectedEpisodes: [
          { patientOID: 0, episodeOID: 7, isNonPatient: true, nonPatientName: 'DOE, JANE', patientName: 'DOE, JANE (Non-Patient)' },
        ],
      });
      let choice: DocumentEpisodesChoice | undefined;
      component.confirmed.subscribe((c) => (choice = c));
      component.ok();
      expect(choice?.selectedPatients).toEqual([
        { PatientOID: 0, EncounterOID: 0, EpisodeOID: 7, IsNonPatient: true, NonPatientName: 'DOE, JANE' },
      ]);
    });

    it('in record-selection mode emits parameters then predefined and no patients', () => {
      const p = { Name: 'P' };
      const d = { Name: 'D' };
      criteria.buildPayload.and.returnValue({
        parameters: [p],
        predefined: [d],
        documentFunction: 'F1',
        recordSelection: true,
        selectedEpisodes: [{ patientOID: 1 }],
      });
      let choice: DocumentEpisodesChoice | undefined;
      component.confirmed.subscribe((c) => (choice = c));
      component.ok();
      expect(choice?.useRecordSelection).toBeTrue();
      expect(choice?.selectedPatients).toEqual([]);
      expect(choice?.selectionCriteria).toEqual([p, d] as never);
    });

    it('falls back to the first function when none is chosen', () => {
      criteria.buildPayload.and.returnValue({ parameters: [], predefined: [] });
      let choice: DocumentEpisodesChoice | undefined;
      component.confirmed.subscribe((c) => (choice = c));
      component.ok();
      expect(choice?.functionCode).toBe('F1');
      expect(choice?.selectedPatients).toEqual([]);
    });

    it('falls back to an empty function code when the function list is empty', () => {
      component.functionList = [];
      criteria.buildPayload.and.returnValue({ parameters: [], predefined: [] });
      let choice: DocumentEpisodesChoice | undefined;
      component.confirmed.subscribe((c) => (choice = c));
      component.ok();
      expect(choice?.functionCode).toBe('');
    });
  });

  it('passes the linked functions to the criteria (focus name for the episode label)', () => {
    // Set as modal initialState, before the first change detection.
    const functions = [{ FunctionCode: 'FEE', FunctionName: 'Focus Study - Encounter', FocusName: 'SEPSIS' }];
    fixture = TestBed.createComponent(DocumentEpisodesModalComponent);
    fixture.componentInstance.functionDetails = functions as never;
    fixture.detectChanges();
    const stub = fixture.debugElement.query((d) => d.componentInstance instanceof StubCriteriaComponent)
      .componentInstance as StubCriteriaComponent;
    expect(stub.functionDetails()).toEqual(functions);
  });

  it('close hides the modal without emitting', () => {
    const spy = jasmine.createSpy('confirmed');
    component.confirmed.subscribe(spy);
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
    expect(spy).not.toHaveBeenCalled();
  });

  it('completes the confirmed emitter on destroy', () => {
    const spy = jasmine.createSpy('complete');
    component.confirmed.subscribe({ complete: spy });
    fixture.destroy();
    expect(spy).toHaveBeenCalled();
  });

  it('template: the close icon and Close button hide, OK button validates', () => {
    byId(DocumentEpisodesModalTestIds.close)?.click();
    byId(DocumentEpisodesModalTestIds.cancel)?.click();
    expect(modalRef.hide).toHaveBeenCalledTimes(2);
    criteria.isValid.and.returnValue(false);
    byId(DocumentEpisodesModalTestIds.ok)?.click();
    expect(component.submitted()).toBeTrue();
  });
});
