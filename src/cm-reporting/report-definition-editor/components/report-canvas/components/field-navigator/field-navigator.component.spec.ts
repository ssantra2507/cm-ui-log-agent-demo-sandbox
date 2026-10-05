import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { fieldKey } from '../../../../services/field-tree';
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
  let confirmed: Subject<unknown>;

  beforeEach(async () => {
    confirmed = new Subject();
    modalService = jasmine.createSpyObj('BsModalService', ['show']);
    modalService.show.and.returnValue({ content: { confirmed } } as never);

    await TestBed.configureTestingModule({
      imports: [FieldNavigatorComponent],
      providers: [{ provide: BsModalService, useValue: modalService }],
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
});
