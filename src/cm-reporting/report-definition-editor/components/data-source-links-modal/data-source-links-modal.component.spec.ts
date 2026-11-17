import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackLinkInfo } from 'projects/cm-midas-api/model/reporTrackLinkInfo';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { DataSourceLinksModalComponent, DataSourceLinksResult } from './data-source-links-modal.component';

describe('DataSourceLinksModalComponent ("View links", legacy SQLReporting/LinkForm.vb)', () => {
  let fixture: ComponentFixture<DataSourceLinksModalComponent>;
  let component: DataSourceLinksModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let reporting: jasmine.SpyObj<ReportingService>;
  let onHidden: Subject<void>;

  const lastNameField = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'LastName', DisplayName: 'Last Name' };
  const oidField = { SQLSchema: 'CSQL', SQLTable: 'Encounter', SQLField: 'PatientOID', DisplayName: 'Patient OID' };
  const patient: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Patient', DisplayName: 'Patient', Fields: [lastNameField] };
  const encounter: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Encounter', DisplayName: 'Encounter', Fields: [oidField] };

  const link = (overrides: Partial<ReporTrackLinkInfo> = {}): ReporTrackLinkInfo => ({
    SQLSchemaFrom: 'CSQL',
    SQLTableFrom: 'Patient',
    SQLFieldFrom: 'LastName',
    SQLSchemaTo: 'CSQL',
    SQLTableTo: 'Encounter',
    SQLFieldTo: 'PatientOID',
    DisplayableData: 'Patient.Last Name -> Encounter.Patient OID',
    ...overrides,
  });

  const create = (overrides: Partial<DataSourceLinksModalComponent> = {}): DataSourceLinksModalComponent => {
    fixture = TestBed.createComponent(DataSourceLinksModalComponent);
    const comp = fixture.componentInstance;
    comp.sources = [patient, encounter];
    comp.trees = [patient, encounter];
    comp.initialLinks = [];
    comp.initialPreserve = false;
    comp.readOnly = false;
    Object.assign(comp, overrides);
    fixture.detectChanges();
    return comp;
  };

  beforeEach(async () => {
    onHidden = new Subject();
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    modalService = jasmine.createSpyObj('BsModalService', ['show']);
    modalService.show.and.returnValue({ content: {}, onHidden } as never);
    reporting = jasmine.createSpyObj('ReportingService', ['getAutoLinks']);
    reporting.getAutoLinks.and.returnValue(of({ Links: [link()] }));

    await TestBed.configureTestingModule({
      imports: [DataSourceLinksModalComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: BsModalService, useValue: modalService },
        { provide: ReportingService, useValue: reporting },
      ],
    }).compileComponents();
    component = create();
  });

  it('auto-links on open when manual linking is off and there is more than one source', () => {
    expect(reporting.getAutoLinks).toHaveBeenCalledWith(['CSQL.Patient', 'CSQL.Encounter']);
    expect(component.links().length).toBe(1);
    expect(component.dirty()).toBeFalse(); // open-time regeneration does not dirty the form
  });

  it('does not auto-link on open with Preserve Manual Linking already set', () => {
    reporting.getAutoLinks.calls.reset();
    component = create({ initialPreserve: true, initialLinks: [link()] });
    expect(reporting.getAutoLinks).not.toHaveBeenCalled();
    expect(component.links().length).toBe(1);
  });

  it('does not auto-link on open with only one source', () => {
    reporting.getAutoLinks.calls.reset();
    component = create({ sources: [patient], trees: [patient] });
    expect(reporting.getAutoLinks).not.toHaveBeenCalled();
  });

  it('rows resolve display names from the trees for both ends', () => {
    expect(component.rows()).toEqual([{ fromSource: 'Patient', fromField: 'Last Name', toSource: 'Encounter', toField: 'Patient OID' }]);
  });

  it('onPreserveChanged sets the flag and dirties the form', () => {
    component.onPreserveChanged(new CustomEvent('x', { detail: true }));
    expect(component.preserve()).toBeTrue();
    expect(component.dirty()).toBeTrue();
  });

  describe('inline new/edit form', () => {
    it('openNew starts a blank form; To never offers the From source', () => {
      component.openNew();
      expect(component.formMode()).toBe('add');
      component.onPick('fromSource', new CustomEvent('x', { detail: 'CSQL.Patient' }));
      expect(component.toSourceOptions().some((o) => o.key === 'CSQL.Patient')).toBeFalse();
    });

    it('choosing a From source clears the field, and clears To if it now matches From', () => {
      component.openNew();
      component.onPick('toSource', new CustomEvent('x', { detail: 'CSQL.Patient' }));
      component.onPick('fromSource', new CustomEvent('x', { detail: 'CSQL.Patient' }));
      expect(component.toSource()).toBe('');
      expect(component.toField()).toBe('');
    });

    it('recreates the Field dropdown element whenever its Source changes, so a leftover popup scroll position can never carry over (AB#1785528)', () => {
      const bare: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Bare', DisplayName: 'Bare', Fields: [{ SQLField: 'F' }] };
      component = create({ initialPreserve: true, sources: [patient, encounter, bare], trees: [patient, encounter, bare] });
      component.openNew();
      fixture.detectChanges();
      const fromFieldBefore = fixture.nativeElement.querySelector(`[data-testid="${component.testIds.fromField}"]`);
      const toFieldBefore = fixture.nativeElement.querySelector(`[data-testid="${component.testIds.toField}"]`);

      component.onPick('fromSource', new CustomEvent('x', { detail: 'CSQL.Patient' }));
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector(`[data-testid="${component.testIds.fromField}"]`)).not.toBe(fromFieldBefore);

      component.onPick('toSource', new CustomEvent('x', { detail: 'CSQL.Bare' }));
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector(`[data-testid="${component.testIds.toField}"]`)).not.toBe(toFieldBefore);
    });

    it('editLink seeds the form from the existing row', () => {
      component = create({ initialLinks: [link()], initialPreserve: true });
      component.editLink(0);
      expect(component.formMode()).toBe(0);
      expect(component.fromSource()).toBe('CSQL.Patient');
      expect(component.fromField()).toBe('LastName');
    });

    it('saveLink refuses an incomplete pick, a same-source link, and a duplicate', () => {
      component = create({ initialLinks: [link()], initialPreserve: true });
      component.openNew();
      component.saveLink();
      expect(component.formError()).toBe('Required');

      component.onPick('fromSource', new CustomEvent('x', { detail: 'CSQL.Patient' }));
      component.onPick('fromField', new CustomEvent('x', { detail: 'LastName' }));
      component.onPick('toSource', new CustomEvent('x', { detail: 'CSQL.Patient' }));
      // toSourceOptions excludes From, but set it directly to exercise the same-source guard.
      component.onPick('toField', new CustomEvent('x', { detail: 'LastName' }));
      component.saveLink();
      expect(component.formError()).toBe('A link must join two different data sources.');

      component.onPick('toSource', new CustomEvent('x', { detail: 'CSQL.Encounter' }));
      component.onPick('toField', new CustomEvent('x', { detail: 'PatientOID' }));
      component.saveLink();
      expect(component.formError()).toBe('That link already exists.');
    });

    it('saveLink adds a new link and marks the form dirty/manually-edited', () => {
      component = create({ initialPreserve: true });
      component.openNew();
      component.onPick('fromSource', new CustomEvent('x', { detail: 'CSQL.Patient' }));
      component.onPick('fromField', new CustomEvent('x', { detail: 'LastName' }));
      component.onPick('toSource', new CustomEvent('x', { detail: 'CSQL.Encounter' }));
      component.onPick('toField', new CustomEvent('x', { detail: 'PatientOID' }));
      component.saveLink();
      expect(component.links().length).toBe(1);
      expect(component.dirty()).toBeTrue();
      expect(component.formMode()).toBeNull();
    });

    it('removeLink removes the row and shifts an open edit form index', () => {
      component = create({ initialLinks: [link(), link({ SQLFieldFrom: 'FirstName' })], initialPreserve: true });
      component.editLink(1);
      component.removeLink(0);
      expect(component.links().length).toBe(1);
      expect(component.formMode()).toBe(0); // was 1, shifted down
    });

    it('cancelForm closes the inline form', () => {
      component.openNew();
      component.cancelForm();
      expect(component.formMode()).toBeNull();
    });
  });

  /** Opened with Preserve on (no open-time auto-link), then switched off so Auto-link is enabled. */
  const openWithoutAutoLink = (overrides: Partial<DataSourceLinksModalComponent> = {}): DataSourceLinksModalComponent => {
    const comp = create({ ...overrides, initialPreserve: true });
    comp.preserve.set(false);
    reporting.getAutoLinks.calls.reset();
    return comp;
  };

  describe('clearAll', () => {
    it('is a no-op with no links', () => {
      // The default open auto-links (Preserve off, two sources), so start from an empty list instead.
      component = create({ initialPreserve: true });
      component.clearAll();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('confirms, then clears on Yes', () => {
      component = create({ initialLinks: [link()], initialPreserve: true });
      component.clearAll();
      expect(modalService.show).toHaveBeenCalled();
      (modalService.show.calls.mostRecent().returnValue as { content: { value?: string } }).content.value = 'Yes';
      onHidden.next();
      expect(component.links()).toEqual([]);
      expect(component.dirty()).toBeTrue();
    });

    it('does nothing on No', () => {
      component = create({ initialLinks: [link()], initialPreserve: true });
      component.clearAll();
      (modalService.show.calls.mostRecent().returnValue as { content: { value?: string } }).content.value = 'No';
      onHidden.next();
      expect(component.links().length).toBe(1);
    });
  });

  describe('autoLink', () => {
    it('is disabled while Preserve Manual Linking is checked', () => {
      component = create({ initialPreserve: true });
      reporting.getAutoLinks.calls.reset();
      component.autoLink();
      expect(reporting.getAutoLinks).not.toHaveBeenCalled();
    });

    it('confirms before replacing existing links', () => {
      component = openWithoutAutoLink({ initialLinks: [link()] });
      component.autoLink();
      expect(modalService.show).toHaveBeenCalled();
      expect(reporting.getAutoLinks).not.toHaveBeenCalled();
      (modalService.show.calls.mostRecent().returnValue as { content: { value?: string } }).content.value = 'Yes';
      onHidden.next();
      expect(reporting.getAutoLinks).toHaveBeenCalled();
      expect(component.dirty()).toBeTrue();
    });

    it('does not replace existing links on No', () => {
      component = openWithoutAutoLink({ initialLinks: [link()] });
      component.autoLink();
      (modalService.show.calls.mostRecent().returnValue as { content: { value?: string } }).content.value = 'No';
      onHidden.next();
      expect(reporting.getAutoLinks).not.toHaveBeenCalled();
    });

    it('runs immediately with no existing links', () => {
      component = openWithoutAutoLink();
      component.autoLink();
      expect(modalService.show).not.toHaveBeenCalled();
      expect(reporting.getAutoLinks).toHaveBeenCalledWith(['CSQL.Patient', 'CSQL.Encounter']);
      expect(component.links().length).toBe(1);
    });

    it('is a no-op while an auto-link is already running', () => {
      component = openWithoutAutoLink();
      component.busy.set(true);
      component.autoLink();
      expect(reporting.getAutoLinks).not.toHaveBeenCalled();
    });

    it('treats the "unable to link" marker row as an empty result with an error message', () => {
      component = openWithoutAutoLink();
      reporting.getAutoLinks.and.returnValue(of({ Links: [{ DisplayableData: '*Unable to link data sources.' } as ReporTrackLinkInfo] }));
      component.autoLink();
      expect(component.links()).toEqual([]);
      expect(component.errorMessage()).toBe('Unable to link data sources');
    });

    it('treats a missing Links array as an empty result', () => {
      component = openWithoutAutoLink();
      reporting.getAutoLinks.and.returnValue(of({} as never));
      component.autoLink();
      expect(component.links()).toEqual([]);
    });

    it('reports a transport failure', () => {
      component = openWithoutAutoLink();
      reporting.getAutoLinks.and.returnValue(throwError(() => new Error('boom')));
      component.autoLink();
      expect(component.errorMessage()).toBe('Unable to link data sources');
      expect(component.busy()).toBeFalse();
    });

    it('turns an open Edit form into a New link draft when the list is replaced', () => {
      component = openWithoutAutoLink({ initialLinks: [link()] });
      component.editLink(0);
      component.autoLink();
      (modalService.show.calls.mostRecent().returnValue as { content: { value?: string } }).content.value = 'Yes';
      onHidden.next();
      expect(component.formMode()).toBe('add');
    });
  });

  describe('apply', () => {
    it('is a no-op when readOnly or not dirty', () => {
      const applied: DataSourceLinksResult[] = [];
      component.applied.subscribe((a) => applied.push(a));
      component.apply();
      expect(applied.length).toBe(0);
    });

    it('refuses to apply while a duplicate row remains', () => {
      component = create({ initialLinks: [link(), link()], initialPreserve: true });
      component.dirty.set(true);
      const applied: DataSourceLinksResult[] = [];
      component.applied.subscribe((a) => applied.push(a));
      component.apply();
      expect(applied.length).toBe(0);
      expect(component.applyAttempted()).toBeTrue();
    });

    it('asks to preserve manual edits before applying when Preserve is off', () => {
      component = create({ initialPreserve: true });
      component.openNew();
      component.onPick('fromSource', new CustomEvent('x', { detail: 'CSQL.Patient' }));
      component.onPick('fromField', new CustomEvent('x', { detail: 'LastName' }));
      component.onPick('toSource', new CustomEvent('x', { detail: 'CSQL.Encounter' }));
      component.onPick('toField', new CustomEvent('x', { detail: 'PatientOID' }));
      component.saveLink();
      component.preserve.set(false);
      const applied: DataSourceLinksResult[] = [];
      component.applied.subscribe((a) => applied.push(a));
      component.apply();
      expect(modalService.show).toHaveBeenCalled();
      (modalService.show.calls.mostRecent().returnValue as { content: { value?: string } }).content.value = 'Yes';
      onHidden.next();
      expect(component.preserve()).toBeTrue();
      expect(applied.length).toBe(1);
    });

    it('applies directly when there is no unpreserved manual edit', () => {
      component.dirty.set(true);
      const applied: DataSourceLinksResult[] = [];
      component.applied.subscribe((a) => applied.push(a));
      component.apply();
      expect(applied).toEqual([{ links: component.links(), preserveManualLinking: component.preserve() }]);
      expect(modalRef.hide).toHaveBeenCalled();
    });
  });

  describe('branch coverage', () => {
    const answerNext = (value?: string): void => {
      (modalService.show.calls.mostRecent().returnValue as { content: { value?: string } }).content.value = value;
      onHidden.next();
    };

    it('does not auto-link on open when read-only', () => {
      reporting.getAutoLinks.calls.reset();
      component = create({ readOnly: true });
      expect(reporting.getAutoLinks).not.toHaveBeenCalled();
    });

    describe('row display names', () => {
      it('falls back to DisplayableData when neither end is a known source', () => {
        component = create({
          initialPreserve: true,
          initialLinks: [
            link({
              SQLSchemaFrom: 'X',
              SQLTableFrom: 'Ghost',
              SQLFieldFrom: 'G1',
              SQLSchemaTo: 'X',
              SQLTableTo: 'Other',
              SQLFieldTo: 'O1',
              DisplayableData: 'Ghost.Name --> Other.Code',
            }),
          ],
        });
        expect(component.rows()).toEqual([{ fromSource: 'Ghost', fromField: 'Name', toSource: 'Other', toField: 'Code' }]);
      });

      it('falls back to the SQL table and field without DisplayableData', () => {
        component = create({
          initialPreserve: true,
          initialLinks: [
            link({ SQLSchemaFrom: 'X', SQLTableFrom: 'T1', SQLFieldFrom: 'F1', SQLSchemaTo: 'X', SQLTableTo: 'T2', SQLFieldTo: 'F2', DisplayableData: undefined }),
          ],
        });
        expect(component.rows()).toEqual([{ fromSource: 'T1', fromField: 'F1', toSource: 'T2', toField: 'F2' }]);
      });

      it('resolves a listed source that is missing from the trees', () => {
        component = create({ initialPreserve: true, trees: [], initialLinks: [link()] });
        expect(component.rows()[0]).toEqual({ fromSource: 'Patient', fromField: 'Last Name', toSource: 'Encounter', toField: 'Patient OID' });
      });
    });

    it('field options list the source\'s fields, use the SQL name when there is no display name, and are empty for no source', () => {
      const bare: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Bare', DisplayName: 'Bare', Fields: [{ SQLField: 'F' }] };
      component = create({ initialPreserve: true, sources: [patient, encounter, bare], trees: [patient, encounter, bare] });
      expect(component.fromFieldOptions()).toEqual([]);
      component.onPick('fromSource', new CustomEvent('x', { detail: 'CSQL.Patient' }));
      expect(component.fromFieldOptions()).toEqual([{ key: 'LastName', text: 'Last Name' }]);
      component.onPick('toSource', new CustomEvent('x', { detail: 'CSQL.Bare' }));
      expect(component.toFieldOptions()).toEqual([{ key: 'F', text: 'F' }]);
    });

    it('field options are sorted like legacy\'s Indirect Field grid — "(… ID)" first, then alphabetical — on both From and To', () => {
      const unsorted: ReporTrackDataSource = {
        SQLSchema: 'CSQL',
        SQLTableName: 'Unsorted',
        DisplayName: 'Unsorted',
        Fields: [
          { SQLField: 'Desc', DisplayName: 'Description' },
          { SQLField: 'Abs', DisplayName: 'ABSTRACT_COL' },
          { SQLField: 'Id', DisplayName: '(Quality Management ID)' },
          { SQLField: 'Loc', DisplayName: 'Location' },
        ],
      };
      component = create({ initialPreserve: true, sources: [unsorted, encounter], trees: [unsorted, encounter] });
      component.onPick('fromSource', new CustomEvent('x', { detail: 'CSQL.Unsorted' }));
      component.onPick('toSource', new CustomEvent('x', { detail: 'CSQL.Unsorted' }));
      const expected = [
        { key: 'Id', text: '(Quality Management ID)' },
        { key: 'Abs', text: 'ABSTRACT_COL' },
        { key: 'Desc', text: 'Description' },
        { key: 'Loc', text: 'Location' },
      ];
      expect(component.fromFieldOptions()).toEqual(expected);
      expect(component.toFieldOptions()).toEqual(expected);
    });

    it('choosing a To source clears the To field', () => {
      component.openNew();
      component.onPick('toSource', new CustomEvent('x', { detail: 'CSQL.Encounter' }));
      component.onPick('toField', new CustomEvent('x', { detail: 'PatientOID' }));
      component.onPick('toSource', new CustomEvent('x', { detail: 'CSQL.Patient' }));
      expect(component.toField()).toBe('');
    });

    it('editLink leaves both ends blank for a link whose sources are not listed', () => {
      component = create({
        initialPreserve: true,
        initialLinks: [link({ SQLSchemaFrom: 'X', SQLTableFrom: 'Ghost', SQLSchemaTo: 'X', SQLTableTo: 'Other' })],
      });
      component.editLink(0);
      expect(component.fromSource()).toBe('');
      expect(component.fromField()).toBe('');
      expect(component.toSource()).toBe('');
      expect(component.toField()).toBe('');
    });

    it('saving an edited link replaces it in place', () => {
      component = create({ initialPreserve: true, initialLinks: [link({ DisplayableData: 'old text' })] });
      component.editLink(0);
      component.saveLink();
      expect(component.links().length).toBe(1);
      expect(component.links()[0].DisplayableData).toBe('Patient.Last Name -> Encounter.Patient OID');
      expect(component.manualEdited()).toBeTrue();
    });

    it('refuses a link that repeats an existing one the other way round', () => {
      component = create({ initialPreserve: true, initialLinks: [link()] });
      component.openNew();
      component.onPick('fromSource', new CustomEvent('x', { detail: 'CSQL.Encounter' }));
      component.onPick('fromField', new CustomEvent('x', { detail: 'PatientOID' }));
      component.onPick('toSource', new CustomEvent('x', { detail: 'CSQL.Patient' }));
      component.onPick('toField', new CustomEvent('x', { detail: 'LastName' }));
      component.saveLink();
      expect(component.formError()).toBe('That link already exists.');
    });

    it('flags a reversed repeat already in the loaded list', () => {
      const reversed = link({
        SQLTableFrom: 'Encounter',
        SQLFieldFrom: 'PatientOID',
        SQLTableTo: 'Patient',
        SQLFieldTo: 'LastName',
      });
      component = create({ initialPreserve: true, initialLinks: [link(), reversed] });
      expect([...component.duplicateRows()]).toEqual([1]);
    });

    it('removing the row being edited closes the form; removing another leaves an Add form alone', () => {
      component = create({ initialPreserve: true, initialLinks: [link(), link({ SQLFieldFrom: 'FirstName' })] });
      component.editLink(1);
      component.removeLink(1);
      expect(component.formMode()).toBeNull();

      component.openNew();
      component.removeLink(0);
      expect(component.formMode()).toBe('add');
    });

    it('Clear keeps an open Edit form as a New link draft', () => {
      component = create({ initialPreserve: true, initialLinks: [link()] });
      component.editLink(0);
      component.clearAll();
      answerNext('Yes');
      expect(component.formMode()).toBe('add');
    });

    describe('apply', () => {
      it('is blocked when read-only even if dirty', () => {
        component = create({ readOnly: true });
        component.dirty.set(true);
        const applied: DataSourceLinksResult[] = [];
        component.applied.subscribe((a) => applied.push(a));
        component.apply();
        expect(applied.length).toBe(0);
      });

      it('is blocked while the open form shows an error', () => {
        component = create({ initialPreserve: true });
        component.openNew();
        component.saveLink(); // incomplete -> "Required"
        component.dirty.set(true);
        const applied: DataSourceLinksResult[] = [];
        component.applied.subscribe((a) => applied.push(a));
        component.apply();
        expect(applied.length).toBe(0);
      });

      it('applies without Preserve when the user answers No', () => {
        component = openWithoutAutoLink({ initialLinks: [link()] });
        component.removeLink(0);
        const applied: DataSourceLinksResult[] = [];
        component.applied.subscribe((a) => applied.push(a));
        component.apply();
        answerNext('No');
        expect(applied).toEqual([{ links: [], preserveManualLinking: false }]);
      });

      it('stays open when the preserve question is dismissed', () => {
        component = openWithoutAutoLink({ initialLinks: [link()] });
        component.removeLink(0);
        const applied: DataSourceLinksResult[] = [];
        component.applied.subscribe((a) => applied.push(a));
        component.apply();
        answerNext(undefined);
        expect(applied.length).toBe(0);
        expect(modalRef.hide).not.toHaveBeenCalled();
      });
    });
  });

  it('close hides without emitting', () => {
    const applied: DataSourceLinksResult[] = [];
    component.applied.subscribe((a) => applied.push(a));
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
    expect(applied.length).toBe(0);
  });
});
