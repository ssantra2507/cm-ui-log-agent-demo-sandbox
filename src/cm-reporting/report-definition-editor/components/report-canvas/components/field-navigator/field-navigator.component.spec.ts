import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { fieldKey } from '../../../../services/field-tree';
import { FieldOptionPromptModalComponent } from '../../../field-option-prompt-modal/field-option-prompt-modal.component';
import { TraversalAttributeModalComponent } from '../../../traversal-attribute-modal/traversal-attribute-modal.component';
import { AddFieldChoice, FieldNavigatorComponent } from './field-navigator.component';

describe('FieldNavigatorComponent ("+ Add field" drawer, §6 Phase 6/7)', () => {
  const lastName = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'LastName', DisplayName: 'Last Name' };
  const provider = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'PCP', DisplayName: 'PCP', ForeignKeyTo: 'CSQL.Providers' };
  const trees: ReporTrackDataSource[] = [
    { SQLSchema: 'CSQL', SQLTableName: 'Patient', DisplayName: 'Patient', FilemanFileNumber: 70, Fields: [lastName, provider] },
    { SQLSchema: 'CSQL_X', SQLTableName: 'Sub', DisplayName: 'Orphan sub-file', FilemanFileNumber: 12.5 },
  ];

  let fixture: ComponentFixture<FieldNavigatorComponent>;
  let component: FieldNavigatorComponent;
  let modalService: jasmine.SpyObj<BsModalService>;
  let reportingService: jasmine.SpyObj<ReportingService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let confirmed: Subject<unknown>;

  beforeEach(async () => {
    confirmed = new Subject();
    modalService = jasmine.createSpyObj('BsModalService', ['show']);
    modalService.show.and.returnValue({ content: { confirmed } } as never);
    reportingService = jasmine.createSpyObj('ReportingService', ['getReportSqlType']);
    reportingService.getReportSqlType.and.returnValue(of(''));
    toastService = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast']);

    await TestBed.configureTestingModule({
      imports: [FieldNavigatorComponent],
      providers: [
        { provide: BsModalService, useValue: modalService },
        { provide: ReportingService, useValue: reportingService },
        { provide: ToastNotificationService, useValue: toastService },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(FieldNavigatorComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('trees', trees);
    fixture.componentRef.setInput('placedKeys', new Set([fieldKey(lastName)]));
    fixture.detectChanges();
  });

  it('lists only whole-number files at the root', () => {
    expect(component.roots().map((r) => r.DisplayName)).toEqual(['Patient']);
  });

  it('selectSource / selectFormulas / selectRegular drive selectedKey and clear the search term', () => {
    component.term.set('x');
    component.selectSource(trees[0], []);
    expect(component.selectedKey()).toBe(component.sourceKey(trees[0]));
    expect(component.term()).toBe('');

    component.selectFormulas();
    expect(component.selectedKey()).toBe('formulas');

    component.selectRegular();
    expect(component.selectedKey()).toBe('regular');
  });

  describe('validSelection — stale selection cleared when source is removed from trees', () => {
    it('returns the selection unchanged while the source is still in trees', () => {
      component.selectSource(trees[0], []);
      expect(component.validSelection()).toEqual(component.selection());
      expect(component.selectedKey()).toBe(component.sourceKey(trees[0]));
    });

    it('returns null and resets selectedKey when the selected source is removed from trees', () => {
      component.selectSource(trees[0], []);
      expect(component.validSelection()).not.toBeNull();
      // Remove the selected source from trees
      fixture.componentRef.setInput('trees', []);
      fixture.detectChanges();
      expect(component.validSelection()).toBeNull();
      expect(component.selectedKey()).toBe('');
    });

    it('returns null when the selected subtable source is removed from its parent ChildDataSources', () => {
      const sub: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Visits', DisplayName: 'Visits', FilemanFileNumber: 70.01 };
      const parentWithChild: ReporTrackDataSource = { ...trees[0], ChildDataSources: [sub] };
      fixture.componentRef.setInput('trees', [parentWithChild]);
      fixture.detectChanges();
      component.selectSource(sub, [parentWithChild]);
      expect(component.validSelection()).not.toBeNull();
      // Remove the child by updating to parent without ChildDataSources
      fixture.componentRef.setInput('trees', [trees[0]]);
      fixture.detectChanges();
      expect(component.validSelection()).toBeNull();
      expect(component.selectedKey()).toBe('');
    });

    it('passes through formulas / regular selections unchanged regardless of trees', () => {
      component.selectFormulas();
      fixture.componentRef.setInput('trees', []);
      fixture.detectChanges();
      expect(component.validSelection()?.kind).toBe('formulas');
      expect(component.selectedKey()).toBe('formulas');

      component.selectRegular();
      expect(component.validSelection()?.kind).toBe('regular');
    });

    it('null selection stays null regardless of trees', () => {
      expect(component.selection()).toBeNull();
      expect(component.validSelection()).toBeNull();
      expect(component.selectedKey()).toBe('');
    });
  });

  it('really disables a placed non-traversable field, but keeps a placed traversal field pickable', () => {
    expect(component.isDisabled(lastName)).toBeTrue();
    expect(component.isDisabled(provider)).toBeFalse();
    expect(component.traversable(provider)).toBeTrue();
    expect(component.traversable(lastName)).toBeFalse();
  });

  it('isOpen defaults roots open and subtables closed, and setOpen flips that', () => {
    expect(component.isOpen(trees[0], 0)).toBeTrue();
    component.setOpen(trees[0], 0, false);
    expect(component.isOpen(trees[0], 0)).toBeFalse();
  });

  it('onSearch sets the term from a CustomEvent detail; onSearchCleared resets it', () => {
    component.onSearch(new CustomEvent('x', { detail: 'last' }));
    expect(component.term()).toBe('last');
    expect(component.searching()).toBeTrue();
    expect(component.results().length).toBe(1);
    component.onSearchCleared();
    expect(component.term()).toBe('');
    expect(component.searching()).toBeFalse();
  });

  /** "Search all fields…" only ever searched the source tree (`searchFields`) — a formula's own name (e.g.
   *  "prishu1", visible under the Formulas category) never matched, even though it IS a field you can add. */
  describe('formulas in "Search all fields"', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('formulas', [
        { OID: 1, DisplayName: 'prishu1' },
        { OID: 2, DisplayName: 'CSQL:Prishu2' },
        { OID: 3, DisplayName: 'Age' },
      ]);
    });

    it('matches a formula by name, case-insensitively, alongside any matching fields', () => {
      component.onSearch(new CustomEvent('x', { detail: 'prishu' }));
      expect(component.matchedFormulas().map((f) => f.DisplayName)).toEqual(['prishu1', 'CSQL:Prishu2']);
    });

    it('addFormula on a search-matched formula emits "formula", same as picking it from the Formulas category', () => {
      component.onSearch(new CustomEvent('x', { detail: 'Age' }));
      const picks: AddFieldChoice[] = [];
      component.chosen.subscribe((c) => picks.push(c));
      component.addFormula(component.matchedFormulas()[0]);
      expect(picks).toEqual([{ kind: 'formula', formula: { OID: 3, DisplayName: 'Age' } }]);
    });

    it('is empty when the term matches no field and no formula', () => {
      component.onSearch(new CustomEvent('x', { detail: 'zzz-no-match' }));
      expect(component.matchedFormulas()).toEqual([]);
      expect(component.results()).toEqual([]);
    });
  });

  it('pickField on a non-traversable field emits "field" immediately, with the right hop data', () => {
    // lastName is already placed in this band (beforeEach), so it is disabled — pick an unplaced field.
    const firstName = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'FirstName', DisplayName: 'First Name' };
    const picks: AddFieldChoice[] = [];
    component.chosen.subscribe((c) => picks.push(c));
    component.pickField(trees[0], [trees[0]], firstName);
    expect(picks.length).toBe(1);
    expect(picks[0]).toEqual(
      jasmine.objectContaining({
        kind: 'field',
        sourceData: [fieldKey(firstName)],
        displayName: 'First Name',
        lastField: firstName,
        hasMethod: false,
        sourcePath: [trees[0]],
      })
    );
  });

  it('pickField on an already-placed non-traversable field is a no-op', () => {
    const picks: AddFieldChoice[] = [];
    component.chosen.subscribe((c) => picks.push(c));
    expect(component.isDisabled(lastName)).toBeTrue();
    component.pickField(trees[0], [trees[0]], lastName);
    expect(picks.length).toBe(0);
  });

  it('pickField on a traversable field opens the traversal dialog and emits the combined chain on confirm', () => {
    const picks: AddFieldChoice[] = [];
    component.chosen.subscribe((c) => picks.push(c));
    component.pickField(trees[0], [trees[0]], provider);
    expect(modalService.show).toHaveBeenCalled();
    const nameField = { SQLSchema: 'CSQL', SQLTable: 'Providers', SQLField: 'Name', DisplayName: 'Name' };
    confirmed.next([nameField]);
    expect(picks.length).toBe(1);
    expect(picks[0]).toEqual(
      jasmine.objectContaining({ sourceData: [fieldKey(provider), fieldKey(nameField)], displayName: 'PCP Name' })
    );
  });

  it('addFormula / addText / addSpecial emit their respective choice kinds', () => {
    const picks: AddFieldChoice[] = [];
    component.chosen.subscribe((c) => picks.push(c));
    const formula = { OID: 1, DisplayName: 'Age' } as never;
    component.addFormula(formula);
    component.addText();
    component.addSpecial({ type: 5, text: 'Page Number', scope: 'anyFreeBand' } as never);
    expect(picks.map((p) => p.kind)).toEqual(['formula', 'text', 'special']);
  });

  it('formula, text and special rows add only through "+ Add" — a click on the row itself adds nothing', () => {
    const picks: AddFieldChoice[] = [];
    component.chosen.subscribe((c) => picks.push(c));
    const host = fixture.nativeElement as HTMLElement;
    const byTestId = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`);

    fixture.componentRef.setInput('formulas', [{ OID: 1, DisplayName: 'Age' }]);
    component.selectFormulas();
    fixture.detectChanges();
    const formulaAdd = byTestId(component.testIds.formula + '-0');
    expect(formulaAdd.tagName).toBe('BUTTON');
    expect(formulaAdd.getAttribute('aria-label')).toBe('Add Age');
    // Icon only: the name is in aria-label / title, no visible "Add" text.
    expect((formulaAdd.textContent ?? '').trim()).toBe('');
    expect(formulaAdd.getAttribute('title')).toBe('Add');
    (formulaAdd.closest('.field-row').querySelector('.row-name') as HTMLElement).click();
    expect(picks.length).toBe(0);
    formulaAdd.click();
    expect(picks.map((p) => p.kind)).toEqual(['formula']);

    fixture.componentRef.setInput('allowText', true);
    fixture.componentRef.setInput('specialFields', [{ type: 5, text: 'Page Number', scope: 'pageHeaderFooter' }]);
    component.selectRegular();
    fixture.detectChanges();
    const textAdd = byTestId(component.testIds.text);
    const specialAdd = byTestId(component.testIds.special + '-0');
    expect(specialAdd.getAttribute('aria-label')).toBe('Add Page Number');
    (textAdd.closest('.field-row') as HTMLElement).click();
    (specialAdd.closest('.field-row').querySelector('.row-name') as HTMLElement).click();
    expect(picks.length).toBe(1);
    textAdd.click();
    specialAdd.click();
    expect(picks.map((p) => p.kind)).toEqual(['formula', 'text', 'special']);
  });

  it('showRegular is true when allowText or specialFields are present, false otherwise', () => {
    expect(component.showRegular()).toBeFalse();
    fixture.componentRef.setInput('allowText', true);
    fixture.detectChanges();
    expect(component.showRegular()).toBeTrue();
  });

  describe('branch coverage', () => {
    const sub: ReporTrackDataSource = { SQLSchema: 'CSQL_Patient', SQLTableName: 'Visits', DisplayName: 'Visits', FilemanFileNumber: 70.01 };

    it('treats a missing tree list as no roots', () => {
      fixture.componentRef.setInput('trees', null);
      fixture.detectChanges();
      expect(component.roots()).toEqual([]);
      expect(component.results()).toEqual([]);
    });

    it('roots start open and subtables closed; setOpen only flips a node that differs', () => {
      const root = trees[0];
      expect(component.isOpen(root, 0)).toBeTrue();
      component.setOpen(root, 0, true); // already open: no-op
      expect(component.isOpen(root, 0)).toBeTrue();

      expect(component.isOpen(sub, 1)).toBeFalse();
      component.setOpen(sub, 1, true);
      expect(component.isOpen(sub, 1)).toBeTrue();
      component.setOpen(sub, 1, false);
      expect(component.isOpen(sub, 1)).toBeFalse();
    });

    it('hasSubtables reflects ChildDataSources', () => {
      expect(component.hasSubtables(trees[0])).toBeFalse();
      expect(component.hasSubtables({ ...trees[0], ChildDataSources: [sub] })).toBeTrue();
    });

    it('a placed multi-hop key does not disable its first hop', () => {
      fixture.componentRef.setInput('placedKeys', new Set([`${fieldKey(lastName)}|CSQL.Providers.Name`]));
      fixture.detectChanges();
      expect(component.isDisabled(lastName)).toBeFalse();
    });

    it('nothing is disabled without a placed-key set', () => {
      fixture.componentRef.setInput('placedKeys', null);
      fixture.detectChanges();
      expect(component.isDisabled(lastName)).toBeFalse();
    });

    it('onSearch reads the input element when the event has no string detail', () => {
      component.onSearch({ detail: 3, target: { value: 'pcp' } } as unknown as Event);
      expect(component.term()).toBe('pcp');
      expect(component.results().map((r) => r.field.SQLField)).toEqual(['PCP']);
      component.onSearch({ target: null } as unknown as Event);
      expect(component.term()).toBe('');
    });

    it('a blank search term is not searching', () => {
      component.term.set('   ');
      expect(component.searching()).toBeFalse();
    });

    it('special fields alone show the Regular section; none hide it', () => {
      fixture.componentRef.setInput('specialFields', [{ type: 5, text: 'Page Number', scope: 'pageHeaderFooter' }]);
      fixture.detectChanges();
      expect(component.showRegular()).toBeTrue();
      fixture.componentRef.setInput('specialFields', null);
      fixture.detectChanges();
      expect(component.showRegular()).toBeFalse();
    });

    it('names the traversal dialog\'s source "" when it has no display name', () => {
      component.pickField({ ...trees[0], DisplayName: undefined }, [trees[0]], provider);
      const options = modalService.show.calls.mostRecent().args[1] as unknown as { initialState: { sourceName: string } };
      expect(options.initialState.sourceName).toBe('');
    });

    it('flags a pick whose hop chain carries a method', () => {
      const picks: AddFieldChoice[] = [];
      component.chosen.subscribe((c) => picks.push(c));
      component.pickField(trees[0], [trees[0]], provider);
      confirmed.next([{ SQLSchema: 'CSQL', SQLTable: 'Providers', SQLField: 'Age', DisplayName: 'Age', HasMethod: true }]);
      expect(picks[0]).toEqual(jasmine.objectContaining({ kind: 'field', hasMethod: true }));
    });

    it('key and sourceKey expose the stable identities', () => {
      expect(component.key(lastName)).toBe(fieldKey(lastName));
      expect(component.sourceKey(trees[0])).toBe('ds:CSQL.Patient');
    });
  });

  describe('field options (⚙ — legacy Fields-list right-click menu)', () => {
    const parent: ReporTrackDataSource = {
      SQLSchema: 'CSQL',
      SQLTableName: 'Patient',
      DisplayName: 'Patient',
      FilemanFileNumber: 70,
      PrimaryKeys: ['ID'],
    };
    const child: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Visits', DisplayName: 'Visits', FilemanFileNumber: 70.01 };
    const path = [parent, child];
    const amount = { SQLSchema: 'CSQL', SQLTable: 'Visits', SQLField: 'Amount', DisplayName: 'Amount', SQLDataType: 'Numeric' };
    const note = { SQLSchema: 'CSQL', SQLTable: 'Visits', SQLField: 'Note', DisplayName: 'Note', SQLDataType: 'String' };
    const doctor = {
      SQLSchema: 'CSQL',
      SQLTable: 'Visits',
      SQLField: 'Doctor',
      DisplayName: 'Doctor',
      SQLDataType: 'String',
      ForeignKeyTo: 'CSQL.Providers',
    };
    const visitDate = { SQLSchema: 'CSQL', SQLTable: 'Visits', SQLField: 'VisitDate', DisplayName: 'Visit Date', SQLDataType: 'Date' };

    const keys = (): string[] => component.optionMenuFor(amount, path).map((i) => String(i.key));
    const choose = (field: typeof amount, key: string, sourcePath = path): void => {
      component.openOptions({ stopPropagation: () => undefined, currentTarget: document.createElement('button') } as never, child, sourcePath, field);
      component.onOptionSelected(new CustomEvent('selected', { detail: key }));
    };
    const picked = (): AddFieldChoice[] => {
      const picks: AddFieldChoice[] = [];
      component.chosen.subscribe((c) => picks.push(c));
      return picks;
    };

    it('offers the full grouped menu on a child-table field, numeric aggregates included', () => {
      expect(keys()).toEqual([
        'hdr-occurring', 'occ:1', 'occ:N', 'occ:L',
        'hdr-ordered', 'ord:1', 'ord:N', 'ord:L',
        'hdr-aggregate', 'agg:COUNT', 'agg:DISTINCT_COUNT', 'agg:AVG', 'agg:MEDIAN', 'agg:SDEV', 'agg:SUM', 'agg:VARIANCE',
      ]);
      expect(component.hasOptions(amount, path)).toBeTrue();
    });

    it('limits String / Date / FK fields to Count and Distinct Count, adds Trim for String only', () => {
      const noteKeys = component.optionMenuFor(note, path).map((i) => String(i.key));
      expect(noteKeys).toContain('agg:DISTINCT_COUNT');
      expect(noteKeys).not.toContain('agg:SUM');
      expect(noteKeys.slice(-3)).toEqual(['hdr-trim', 'trim:L', 'trim:R']);
      expect(component.optionMenuFor(visitDate, path).map((i) => String(i.key))).not.toContain('trim:L');
      expect(component.optionMenuFor(doctor, path).map((i) => String(i.key))).not.toContain('agg:AVG');
    });

    it('hides Aggregate in Grand Total and group footers', () => {
      fixture.componentRef.setInput('sectionName', 'Grand Total');
      expect(keys()).not.toContain('hdr-aggregate');
      fixture.componentRef.setInput('sectionName', '--Visits (Footer)');
      expect(keys()).not.toContain('agg:COUNT');
      expect(keys()).toContain('occ:1');
    });

    it('gives a primary key no menu, and a top-level table Trim only — String fields only', () => {
      expect(component.hasOptions({ ...amount, PrimaryKey: true }, path)).toBeFalse();
      expect(component.optionMenuFor(note, [parent]).map((i) => String(i.key))).toEqual(['hdr-trim', 'trim:L', 'trim:R']);
      expect(component.hasOptions(amount, [parent])).toBeFalse();
    });

    it('openOptions opens the menu on its button and toggles it closed on a second click', () => {
      const button = document.createElement('button');
      const event = { stopPropagation: jasmine.createSpy(), currentTarget: button } as never;
      component.openOptions(event, child, path, amount);
      expect(component.optionsOpen()).toBeTrue();
      expect(component.optionsTarget()).toBe(button);
      expect(component.optionsMenuItems().length).toBeGreaterThan(0);
      component.openOptions(event, child, path, amount);
      expect(component.optionsOpen()).toBeFalse();
    });

    it('highlights only the row whose menu is open, and clears it on close', () => {
      const event = { stopPropagation: () => undefined, currentTarget: document.createElement('button') } as never;
      expect(component.isOptionsRow(amount)).toBeFalse();
      component.openOptions(event, child, path, amount);
      expect(component.isOptionsRow(amount)).toBeTrue();
      expect(component.isOptionsRow(note)).toBeFalse();
      component.optionsOpen.set(false);
      expect(component.isOptionsRow(amount)).toBeFalse();
    });

    it('sizes the menu in pixels as a number (Alloy appends "px"), capped at 22rem', () => {
      component.openOptions({ stopPropagation: () => undefined, currentTarget: document.createElement('button') } as never, child, path, amount);
      const height = component.optionsMaxHeight();
      expect(typeof height).toBe('number');
      expect(height).toBeGreaterThanOrEqual(120);
      expect(height).toBeLessThanOrEqual(352);
    });

    it('closes the open menu on a scroll outside it or a resize, but not on a scroll inside it', () => {
      const open = (): void => {
        component.openOptions({ stopPropagation: () => undefined, currentTarget: document.createElement('button') } as never, child, path, amount);
        fixture.detectChanges();
      };
      const host = fixture.nativeElement as HTMLElement;

      open();
      const menu = host.querySelector('sympl-contextual-menu') as HTMLElement;
      const inner = menu.appendChild(document.createElement('div'));
      inner.dispatchEvent(new Event('scroll'));
      expect(component.optionsOpen()).toBeTrue();

      (host.querySelector('.pane-scroll') as HTMLElement).dispatchEvent(new Event('scroll'));
      expect(component.optionsOpen()).toBeFalse();
      expect(component.isOptionsRow(amount)).toBeFalse();

      open();
      window.dispatchEvent(new Event('resize'));
      expect(component.optionsOpen()).toBeFalse();
    });

    it('listens for scrolls only while the menu is open', () => {
      const added = spyOn(document, 'addEventListener').and.callThrough();
      const removed = spyOn(document, 'removeEventListener').and.callThrough();
      fixture.detectChanges();
      expect(added).not.toHaveBeenCalledWith('scroll', jasmine.any(Function), jasmine.anything());

      component.openOptions({ stopPropagation: () => undefined, currentTarget: document.createElement('button') } as never, child, path, amount);
      fixture.detectChanges();
      expect(added).toHaveBeenCalledWith('scroll', jasmine.any(Function), { capture: true, passive: true });

      component.optionsOpen.set(false);
      fixture.detectChanges();
      expect(removed).toHaveBeenCalledWith('scroll', jasmine.any(Function), { capture: true });
    });

    it('openOptions does nothing for a field with no options', () => {
      component.openOptions({ stopPropagation: () => undefined, currentTarget: document.createElement('button') } as never, parent, [parent], amount);
      expect(component.optionsOpen()).toBeFalse();
    });

    it('an aggregate emits the field with MIDS_AGG on the parent table and its keys, no prompt', () => {
      const picks = picked();
      choose(amount, 'agg:SUM');
      expect(modalService.show).not.toHaveBeenCalled();
      expect(picks[0]).toEqual(
        jasmine.objectContaining({
          kind: 'field',
          displayName: 'Amount',
          sourceData: [fieldKey(amount)],
          rightClickCode: 'MIDS_AGG(\'CSQL.Visits.Amount\',"SUM",ID,"","")',
          rightClickSourceSchemaTable: 'CSQL.Patient',
        })
      );
    });

    it('works on an already-added field (the ⚙ path ignores the placed-key rule)', () => {
      fixture.componentRef.setInput('placedKeys', new Set([fieldKey(amount)]));
      const picks = picked();
      choose(amount, 'occ:1');
      expect(picks[0]).toEqual(jasmine.objectContaining({ rightClickCode: 'MIDS_NTH(\'CSQL.Visits.Amount\',"1",ID,"","")' }));
    });

    it('Nth Occurring asks the number first; cancelling emits nothing', () => {
      const picks = picked();
      choose(amount, 'occ:N');
      const options = modalService.show.calls.mostRecent().args[1] as unknown as { initialState: { title: string } };
      expect(modalService.show.calls.mostRecent().args[0]).toBe(FieldOptionPromptModalComponent as never);
      expect(options.initialState.title).toBe('Select Field');
      expect(picks.length).toBe(0);
      confirmed.next('3');
      expect(picks[0]).toEqual(jasmine.objectContaining({ rightClickCode: 'MIDS_NTH(\'CSQL.Visits.Amount\',"3",ID,"","")' }));
    });

    it('a pointer field traverses first, and a KB report joins the hops with @', () => {
      reportingService.getReportSqlType.and.returnValue(of('KB'));
      fixture.componentRef.setInput('reportName', 'R1');
      const picks = picked();
      choose(doctor, 'occ:L');
      expect(modalService.show.calls.mostRecent().args[0]).toBe(TraversalAttributeModalComponent as never);
      confirmed.next([{ SQLSchema: 'CSQL', SQLTable: 'Providers', SQLField: 'Name', DisplayName: 'Name' }]);
      expect(reportingService.getReportSqlType).toHaveBeenCalledWith('R1');
      expect(picks[0]).toEqual(
        jasmine.objectContaining({
          displayName: 'Doctor Name',
          rightClickCode: 'MIDS_NTH(\'CSQL.Visits.Doctor@Name\',"L",ID,"","")',
        })
      );
    });

    it('Nth Ordered By asks the order field ("Ordered By" on the own table), then the number', () => {
      const picks = picked();
      choose(amount, 'ord:N');
      const first = modalService.show.calls.mostRecent().args as unknown as [unknown, { initialState: { title: string; baseField: { ForeignKeyTo: string } } }];
      expect(first[0]).toBe(TraversalAttributeModalComponent);
      expect(first[1].initialState.title).toBe('Ordered By');
      expect(first[1].initialState.baseField.ForeignKeyTo).toBe('CSQL.Visits');
      confirmed.next([visitDate]);
      expect(modalService.show.calls.mostRecent().args[0]).toBe(FieldOptionPromptModalComponent as never);
      confirmed.next('2');
      expect(picks[0]).toEqual(
        jasmine.objectContaining({ rightClickCode: 'MIDS_NORD(\'CSQL.Visits.Amount\',"Visits.VisitDate","2",ID,"","")' })
      );
    });

    it('Trim asks the characters to trim and evaluates against the field\'s own table', () => {
      const picks = picked();
      choose(note, 'trim:R');
      const options = modalService.show.calls.mostRecent().args[1] as unknown as { initialState: { title: string; label: string } };
      expect(options.initialState.title).toBe('Trim By');
      expect(options.initialState.label).toBe('Characters To Trim');
      confirmed.next('7');
      expect(picks[0]).toEqual(
        jasmine.objectContaining({ rightClickCode: 'MIDSTRIM(CSQL.Visits.Note,"7","R")', rightClickSourceSchemaTable: 'CSQL.Visits' })
      );
    });

    it('Trim on a pointer that lands on a non-String field is refused with legacy\'s message', () => {
      const picks = picked();
      choose(doctor, 'trim:L');
      confirmed.next([{ SQLSchema: 'CSQL', SQLTable: 'Providers', SQLField: 'Age', DisplayName: 'Age', SQLDataType: 'Integer' }]);
      expect(toastService.ErrorToast).toHaveBeenCalledWith(jasmine.any(String), 'Selected field must be a character string for Trim function.');
      expect(picks.length).toBe(0);
    });

    it('ignores an unknown menu key', () => {
      const picks = picked();
      choose(amount, 'hdr-occurring');
      expect(picks.length).toBe(0);
      expect(component.optionsOpen()).toBeFalse();
    });
  });
});
