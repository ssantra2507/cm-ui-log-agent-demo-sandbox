import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import {
  ReportingService,
  SqlccCollection,
  SqlccCollSummary,
  SqlccLookupTerm,
} from 'src/cm-services/reporting/reporting.service';
import { CollectionModalComponent } from './collection-modal.component';

/**
 * Stands in for the real `cm-dictionarymultr` (legacy, reactive-forms-only, and itself pulling in
 * `DictionaryService` -> `CoreService`) — same approach `criterion-modal.component.spec.ts` uses for
 * `cm-date`. `formArrayName="fields"` on the host div only needs the named control to exist on the
 * ancestor `[formGroup]`, which `CollectionModalComponent.fieldsForm` already provides, so the stub
 * itself needs no reactive-forms wiring.
 */
@Component({
  standalone: true,
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'cm-dictionarymultr',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: '',
})
class StubDictionaryMultrComponent {
  @Input() dictionary: string;
  @Input() fgName: string;
  @Input() parentArray: unknown;
  @Input() templateItem: unknown;
  @Input() disabled: boolean;
  @Input() fieldLabelText: string;
  @Input() lookuptitle: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  @Output() changed = new EventEmitter<any>();
}

describe('CollectionModalComponent (17.10, legacy ColumnCollections.vb)', () => {
  let fixture: ComponentFixture<CollectionModalComponent>;
  let component: CollectionModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let reporting: jasmine.SpyObj<ReportingService>;
  let onHidden: Subject<void>;

  const term = (oid: number, name: string): SqlccLookupTerm => ({ oid, name });

  const create = (overrides: Partial<CollectionModalComponent> = {}): CollectionModalComponent => {
    fixture = TestBed.createComponent(CollectionModalComponent);
    const comp = fixture.componentInstance;
    comp.collection = null;
    comp.summary = null;
    comp.schemaTables = ['CSQL.Patient'];
    comp.reportSqlType = 'CSQL';
    Object.assign(comp, overrides);
    fixture.detectChanges();
    return comp;
  };

  beforeEach(async () => {
    onHidden = new Subject();
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    modalService = jasmine.createSpyObj('BsModalService', ['show']);
    modalService.show.and.returnValue({ content: {}, onHidden } as never);
    reporting = jasmine.createSpyObj('ReportingService', [
      'loadCollectionParentTables',
      'loadCollectionChildTables',
      'primeCollectionColumns',
      'loadCollectionColumnFields',
      'saveColumnCollection',
    ]);
    reporting.loadCollectionParentTables.and.returnValue(of([term(1, 'Patient'), term(2, 'Encounter')]));
    reporting.loadCollectionChildTables.and.returnValue(of([term(10, 'Visits')]));
    reporting.primeCollectionColumns.and.returnValue(of(true));
    reporting.loadCollectionColumnFields.and.returnValue(of({ initial: { Field: { OID: 200, Name: 'City' } } } as never));
    reporting.saveColumnCollection.and.returnValue(of({ OID: 55 }));

    await TestBed.configureTestingModule({
      imports: [CollectionModalComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: BsModalService, useValue: modalService },
        { provide: ReportingService, useValue: reporting },
      ],
    })
      // `CmCoreModule` pulls in `cm-dictionarymultr`'s real providers (`DictionaryService` -> `CoreService`),
      // which breaks this isolated spec the same way `criterion-modal.component.spec.ts` found — swap in the
      // stub instead.
      .overrideComponent(CollectionModalComponent, {
        remove: { imports: [CmCoreModule] },
        add: { imports: [StubDictionaryMultrComponent] },
      })
      .compileComponents();
    component = create();
  });

  const detail = <T>(value: T): Event => new CustomEvent('x', { detail: value });

  it('loads parent tables for a new collection on init', () => {
    expect(reporting.loadCollectionParentTables).toHaveBeenCalledWith(['CSQL.Patient']);
    expect(component.parentOptions().length).toBe(2);
    expect(component.isEdit()).toBeFalse();
    expect(component.title()).toBe('New Collection');
  });

  it('onParent loads children keyed by name for CSQL, resets downstream state', () => {
    component.chosen.set([{ column: term(1, 'X'), fields: [] }]);
    component.onParent(detail('1'));
    expect(reporting.loadCollectionChildTables).toHaveBeenCalledWith('Patient');
    expect(component.child()).toBeNull();
    expect(component.chosen()).toEqual([]);
    expect(component.childOptions().length).toBe(1);
  });

  it('onParent keys the child-table prime by OID for a KB report', () => {
    component = create({ reportSqlType: 'KB' });
    component.onParent(detail('1'));
    expect(reporting.loadCollectionChildTables).toHaveBeenCalledWith('1');
  });

  it('onParent ignores a no-op re-selection of the same parent', () => {
    component.onParent(detail('1'));
    reporting.loadCollectionChildTables.calls.reset();
    component.onParent(detail('1'));
    expect(reporting.loadCollectionChildTables).not.toHaveBeenCalled();
  });

  it('onChild primes the collection-fields dictionary and clears any chosen columns', () => {
    component.onParent(detail('1'));
    component.chosen.set([{ column: term(1, 'X'), fields: [] }]);
    component.onChild(detail('10'));
    expect(reporting.primeCollectionColumns).toHaveBeenCalledWith(10);
    expect(component.chosen()).toEqual([]);
  });

  it('fields are disabled until a child is chosen, and children until a parent is chosen', () => {
    expect(component.childDisabled()).toBeTrue();
    expect(component.fieldsDisabled()).toBeTrue();
    component.onParent(detail('1'));
    expect(component.childDisabled()).toBeFalse();
    component.onChild(detail('10'));
    expect(component.fieldsDisabled()).toBeFalse();
  });

  it('addField rejects a duplicate column with the per-grid message', () => {
    component.onParent(detail('1'));
    component.onChild(detail('10'));
    component.addField(term(100, 'LastName'));
    component.addField(term(100, 'LastName'));
    expect(component.errorMessage()).toBe('You may only enter one LastName in the Data Column column.');
    expect(component.chosen().length).toBe(1);
  });

  it('addField on a link column fetches and attaches the default indirect field', () => {
    component.onParent(detail('1'));
    component.onChild(detail('10'));
    component.addField(term(101, 'Foo...'));
    expect(reporting.loadCollectionColumnFields).toHaveBeenCalledWith(101);
    expect(component.chosen()[0].fields).toEqual([{ oid: 200, name: 'City' }]);
    expect(component.fieldDetail(component.chosen()[0])).toBe('City');
  });

  it('addField on a plain column does not fetch indirect fields', () => {
    component.onParent(detail('1'));
    component.onChild(detail('10'));
    reporting.loadCollectionColumnFields.calls.reset();
    component.addField(term(100, 'LastName'));
    expect(reporting.loadCollectionColumnFields).not.toHaveBeenCalled();
  });

  const row = (oid: number, name: string): { SQLCCColumn1: DictTerm; SQLCCColumn1Name: string } => ({
    SQLCCColumn1: { OID: oid, Name: name },
    SQLCCColumn1Name: name,
  });

  describe('required labels', () => {
    const labels = (): { text: string; required: boolean }[] =>
      Array.from<HTMLLabelElement>(fixture.nativeElement.querySelectorAll('.dialog-body label.field-label')).map((l) => ({
        text: l.textContent?.trim() ?? '',
        required: l.classList.contains('required'),
      }));

    it('marks Name, Parent and Child table with a leading-asterisk label on a new collection', () => {
      create();
      expect(labels().slice(0, 4)).toEqual([
        { text: 'Name', required: true },
        { text: 'Description', required: false },
        { text: 'Parent table', required: true },
        { text: 'Child table', required: true },
      ]);
    });

    it('leaves the Alloy fields without their own trailing-asterisk label', () => {
      create();
      fixture.nativeElement.querySelectorAll('.dialog-body sympl-text-field, .dialog-body sympl-dropdown').forEach((el: Element) => {
        expect(el.hasAttribute('label')).toBeFalse();
        expect(el.hasAttribute('required')).toBeFalse();
      });
    });
  });

  describe('onFieldsChanged (cm-dictionarymultr output)', () => {
    it('adds every newly-picked row, fetching indirect fields for a link column', () => {
      component.onParent(detail('1'));
      component.onChild(detail('10'));
      component.onFieldsChanged([row(100, 'LastName'), row(101, 'Foo...'), row(0, '')]);
      expect(component.chosen().map((entry) => entry.column.oid)).toEqual([100, 101]);
      expect(reporting.loadCollectionColumnFields).toHaveBeenCalledWith(101);
      expect(component.chosen()[1].fields).toEqual([{ oid: 200, name: 'City' }]);
    });

    it('drops a column the control no longer carries (cleared or deleted by the user)', () => {
      component.onParent(detail('1'));
      component.onChild(detail('10'));
      component.onFieldsChanged([row(100, 'LastName'), row(101, 'Foo...')]);
      component.onFieldsChanged([row(101, 'Foo...')]);
      expect(component.chosen().map((entry) => entry.column.oid)).toEqual([101]);
    });

    it('does not re-fetch indirect fields for a row that was already chosen', () => {
      component.onParent(detail('1'));
      component.onChild(detail('10'));
      component.onFieldsChanged([row(101, 'Foo...')]);
      reporting.loadCollectionColumnFields.calls.reset();
      component.onFieldsChanged([row(101, 'Foo...')]);
      expect(reporting.loadCollectionColumnFields).not.toHaveBeenCalled();
    });

    it('resets `fieldsParentArray` whenever the parent changes', () => {
      component.onParent(detail('1'));
      component.onChild(detail('10'));
      component.onFieldsChanged([row(100, 'LastName')]);
      component.onParent(detail('2'));
      expect(component.fieldsParentArray).toEqual([]);
    });
  });

  describe('fieldsHaveDuplicates (same `duplicates` rule as the Indicator field, blocks Save)', () => {
    const ready = (): void => {
      component.onParent(detail('1'));
      component.onChild(detail('10'));
      component.onName(detail('ABC'));
    };

    it('flags duplicates and blocks Save once two rows carry the same OID', () => {
      ready();
      component.onFieldsChanged([row(100, 'LastName'), row(100, 'LastName')]);
      expect(component.fieldsHaveDuplicates()).toBeTrue();
      expect(component.canSave()).toBeFalse();
    });

    it('is not flagged when every row has a distinct OID', () => {
      ready();
      component.onFieldsChanged([row(100, 'LastName'), row(101, 'Foo...')]);
      expect(component.fieldsHaveDuplicates()).toBeFalse();
      expect(component.canSave()).toBeTrue();
    });

    it('ignores the trailing empty row', () => {
      ready();
      component.onFieldsChanged([row(100, 'LastName'), { SQLCCColumn1: undefined, SQLCCColumn1Name: '' }]);
      expect(component.fieldsHaveDuplicates()).toBeFalse();
    });

    it('clears once the duplicate is resolved, re-enabling Save', () => {
      ready();
      component.onFieldsChanged([row(100, 'LastName'), row(100, 'LastName')]);
      component.onFieldsChanged([row(100, 'LastName'), row(101, 'Foo...')]);
      expect(component.fieldsHaveDuplicates()).toBeFalse();
      expect(component.canSave()).toBeTrue();
    });

    it('resets whenever the child changes', () => {
      ready();
      component.onFieldsChanged([row(100, 'LastName'), row(100, 'LastName')]);
      component.onParent(detail('2'));
      expect(component.fieldsHaveDuplicates()).toBeFalse();
    });
  });

  it('seeds `fieldsParentArray` from the existing columns in edit mode', () => {
    component = create({
      collection: {
        OID: 9,
        ChildTable: { OID: 10, Name: 'Visits' },
        Columns: [{ Column: { OID: 101, Name: 'Foo...' } }],
      },
      summary: { CollectionOID: 9, CollectionName: 'SUMMARY_COL' },
    });
    expect(component.fieldsParentArray).toEqual([
      { SQLCCColumn1: { OID: 101, Name: 'Foo...' }, SQLCCColumn1Name: 'Foo...' },
    ]);
  });

  it('removeField drops a chosen column and clears the error', () => {
    component.onParent(detail('1'));
    component.onChild(detail('10'));
    component.addField(term(100, 'LastName'));
    component.removeField(term(100, 'LastName'));
    expect(component.chosen()).toEqual([]);
  });

  it('onName normalizes and caps the length as the user types', () => {
    component.onName(detail('bad name!'));
    expect(component.name()).toBe('BAD_NAME_');
  });

  describe('save (new collection)', () => {
    it('refuses with a validation error before the rebuild warning', () => {
      component.onName(detail('ABC'));
      component.save();
      expect(component.errorMessage()).toContain('Parent Table');
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('warns about the rebuild, then persists and emits the new OID on confirm', () => {
      component.onParent(detail('1'));
      component.onChild(detail('10'));
      component.onName(detail('ABC'));
      const saved: number[] = [];
      component.saved.subscribe((oid) => saved.push(oid));
      component.save();
      expect(modalService.show).toHaveBeenCalled();
      onHidden.next();
      expect(reporting.saveColumnCollection).toHaveBeenCalled();
      expect(saved).toEqual([55]);
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('keeps the dialog open and shows the server error when the save reports Error', () => {
      reporting.saveColumnCollection.and.returnValue(of({ Error: 'duplicate name' }));
      component.onParent(detail('1'));
      component.onChild(detail('10'));
      component.onName(detail('ABC'));
      const saved: number[] = [];
      component.saved.subscribe((oid) => saved.push(oid));
      component.save();
      onHidden.next();
      expect(saved.length).toBe(0);
      expect(modalRef.hide).not.toHaveBeenCalled();
      expect(modalService.show).toHaveBeenCalledTimes(2); // rebuild warning, then the failure message
    });

    it('shows a failure message when the server call itself errors', () => {
      reporting.saveColumnCollection.and.returnValue(throwError(() => ({ error: 'boom' })));
      component.onParent(detail('1'));
      component.onChild(detail('10'));
      component.onName(detail('ABC'));
      component.save();
      onHidden.next();
      expect(modalService.show).toHaveBeenCalledTimes(2);
    });
  });

  describe('save (edit)', () => {
    const existing: SqlccCollection = {
      OID: 9,
      Name: 'ABC_COL',
      ParentTable: { OID: 1, Name: 'Patient' },
      ChildTable: { OID: 10, Name: 'Visits' },
      ParentSourceData: 'CSQL.Patient^Patient',
      ChildSourceData: 'CSQL_Patient.Visits^Visits',
      Columns: [{ Column: { OID: 100, Name: 'LastName' } }],
      LockID: 3,
    };
    const summary: SqlccCollSummary = { CollectionOID: 9, CollectionName: 'ABC_COL' };

    it('seeds from the existing record and skips the parent-load cascade', () => {
      reporting.loadCollectionParentTables.calls.reset();
      component = create({ collection: existing, summary });
      expect(reporting.loadCollectionParentTables).not.toHaveBeenCalled();
      expect(component.isEdit()).toBeTrue();
      expect(component.name()).toBe('ABC_COL');
      expect(component.chosen()[0].column).toEqual({ oid: 100, name: 'LastName' });
      expect(reporting.primeCollectionColumns).toHaveBeenCalledWith(10);
    });

    it('fixes parent/child disabled and skips the rebuild warning on save', () => {
      component = create({ collection: existing, summary });
      expect(component.childDisabled()).toBeTrue();
      const saved: number[] = [];
      component.saved.subscribe((oid) => saved.push(oid));
      component.save();
      expect(modalService.show).not.toHaveBeenCalled();
      expect(saved).toEqual([55]);
    });

    it('a non-empty LockMessage flips the dialog read-only and shows the message', () => {
      component = create({ collection: { ...existing, LockMessage: 'Locked by Jane' }, summary });
      expect(component.readOnly()).toBeTrue();
      expect(modalService.show).toHaveBeenCalled();
      expect(component.canSave()).toBeFalse();
    });
  });

  it('close hides the modal', () => {
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
  });

  describe('branch coverage', () => {
    const lastMessage = (): string =>
      (modalService.show.calls.mostRecent().args[1] as unknown as { initialState: { message: string } }).initialState.message;

    const ready = (): void => {
      component.onParent(detail('1'));
      component.onChild(detail('10'));
    };

    describe('cascade load failures', () => {
      it('reports a parent-table load failure', () => {
        reporting.loadCollectionParentTables.and.returnValue(throwError(() => new Error('boom')));
        component = create();
        expect(component.errorMessage()).toBe('The parent table list could not be loaded.');
        expect(component.parentOptions()).toEqual([]);
        expect(component.loadingParents()).toBeFalse();
      });

      it('reports a child-table load failure', () => {
        reporting.loadCollectionChildTables.and.returnValue(throwError(() => new Error('boom')));
        component.onParent(detail('1'));
        expect(component.errorMessage()).toBe('The child table list could not be loaded.');
        expect(component.childOptions()).toEqual([]);
        expect(component.loadingChildren()).toBeFalse();
      });

      it('reports a collection-field load failure', () => {
        reporting.primeCollectionColumns.and.returnValue(throwError(() => new Error('boom')));
        ready();
        expect(component.errorMessage()).toBe('The collection field list could not be loaded.');
        expect(component.loadingFields()).toBeFalse();
      });
    });

    describe('dropdown picks', () => {
      it('ignores an empty or unknown parent value', () => {
        reporting.loadCollectionChildTables.calls.reset();
        component.onParent(detail(''));
        component.onParent(detail('999'));
        expect(reporting.loadCollectionChildTables).not.toHaveBeenCalled();
        expect(component.parent()).toBeNull();
      });

      it('reads the value from the input element when the event carries no detail', () => {
        component.onParent({ target: { value: '2' } } as unknown as Event);
        expect(component.parent()).toEqual(term(2, 'Encounter'));
      });

      it('treats an event with neither detail nor target as empty', () => {
        component.onParent({ target: null } as unknown as Event);
        expect(component.parent()).toBeNull();
      });

      it('ignores re-selecting the same child, or an unknown one', () => {
        ready();
        reporting.primeCollectionColumns.calls.reset();
        component.onChild(detail('10'));
        component.onChild(detail('999'));
        expect(reporting.primeCollectionColumns).not.toHaveBeenCalled();
      });

      it('exposes the picks as dropdown keys and the options in Alloy shape', () => {
        expect(component.parentValue()).toBe('');
        expect(component.childValue()).toBe('');
        expect(component.parentDropdown()).toEqual([
          { key: '1', text: 'Patient' },
          { key: '2', text: 'Encounter' },
        ]);
        ready();
        expect(component.parentValue()).toBe('1');
        expect(component.childValue()).toBe('10');
        expect(component.childDropdown()).toEqual([{ key: '10', text: 'Visits' }]);
      });
    });

    describe('field selection', () => {
      it('addField is a no-op until a child is chosen', () => {
        component.addField(term(100, 'LastName'));
        expect(component.chosen()).toEqual([]);
      });

      it('a link column with no default field keeps an empty field list', () => {
        reporting.loadCollectionColumnFields.and.returnValue(of({ initial: { Field: { OID: 0, Name: '' } } } as never));
        ready();
        component.addField(term(101, 'Foo...'));
        expect(component.chosen()[0].fields).toEqual([]);
      });

      it('a link column whose default-field read fails is not an error', () => {
        reporting.loadCollectionColumnFields.and.returnValue(throwError(() => new Error('boom')));
        ready();
        component.addField(term(101, 'Foo...'));
        expect(component.chosen()[0].fields).toEqual([]);
        expect(component.errorMessage()).toBe('');
      });

      it('the default field attaches only to its own column', () => {
        ready();
        component.addField(term(100, 'LastName'));
        component.addField(term(101, 'Foo...'));
        expect(component.chosen()[0].fields).toEqual([]);
        expect(component.chosen()[1].fields).toEqual([{ oid: 200, name: 'City' }]);
      });

      it('a KB report treats a _LNK column as a link column', () => {
        component = create({ reportSqlType: 'KB' });
        ready();
        component.addField(term(102, 'Bar_LNK'));
        expect(reporting.loadCollectionColumnFields).toHaveBeenCalledWith(102);
      });

      it('removeField is a no-op while read-only', () => {
        ready();
        component.addField(term(100, 'LastName'));
        component.lockedReadOnly.set(true);
        component.removeField(term(100, 'LastName'));
        expect(component.chosen().length).toBe(1);
      });

      it('fieldDetail joins a column\'s indirect fields', () => {
        expect(component.fieldDetail({ column: term(1, 'X'), fields: [term(2, 'A'), term(3, 'B')] })).toBe('A, B');
      });
    });

    describe('save', () => {
      it('is a no-op while a save is already running', () => {
        component.saving.set(true);
        expect(component.canSave()).toBeFalse();
        component.save();
        expect(modalService.show).not.toHaveBeenCalled();
        expect(reporting.saveColumnCollection).not.toHaveBeenCalled();
      });

      it('names the server\'s message when the error has no string body', () => {
        reporting.saveColumnCollection.and.returnValue(throwError(() => ({ message: 'Gateway timeout' })));
        ready();
        component.onName(detail('ABC'));
        component.save();
        onHidden.next();
        expect(lastMessage()).toContain('Gateway timeout');
      });

      it('falls back to a generic reason when the error says nothing', () => {
        reporting.saveColumnCollection.and.returnValue(throwError(() => ({})));
        ready();
        component.onName(detail('ABC'));
        component.save();
        onHidden.next();
        expect(lastMessage()).toContain('The collection could not be saved.');
        expect(component.saving()).toBeFalse();
      });

      it('emits OID 0 when the server returns no OID', () => {
        reporting.saveColumnCollection.and.returnValue(of({}));
        ready();
        component.onName(detail('ABC'));
        const saved: number[] = [];
        component.saved.subscribe((oid) => saved.push(oid));
        component.save();
        onHidden.next();
        expect(saved).toEqual([0]);
      });
    });

    describe('edit mode seeding', () => {
      it('uses the record\'s own source data and name when there is no summary', () => {
        component = create({
          collection: {
            OID: 9,
            Name: 'ABC_COL',
            ParentTable: { OID: 1, Name: 'Patient' },
            ChildTable: { OID: 0, Name: '' },
            ParentSourceData: 'CSQL.Patient',
            ChildSourceData: 'CSQL_Patient.Visits',
          },
          summary: null,
        });
        expect(component.title()).toBe('Edit Collection');
        expect(component.description()).toBe('Column collection');
        expect(component.parent()).toEqual({ oid: 1, name: 'CSQL.Patient' });
        expect(component.child()).toEqual({ oid: 0, name: 'CSQL_Patient.Visits' });
        expect(component.chosen()).toEqual([]);
        expect(reporting.primeCollectionColumns).not.toHaveBeenCalled();
      });

      it('falls back to the summary name and maps each column\'s indirect fields', () => {
        component = create({
          collection: {
            OID: 9,
            ChildTable: { OID: 10, Name: 'Visits' },
            Columns: [{ Column: { OID: 101, Name: 'Foo...' }, Fields: [{ Field: { OID: 200, Name: 'City' } }] }],
          },
          summary: { CollectionOID: 9, CollectionName: 'SUMMARY_COL' },
        });
        expect(component.name()).toBe('SUMMARY_COL');
        expect(component.chosen()).toEqual([{ column: { oid: 101, name: 'Foo...' }, fields: [{ oid: 200, name: 'City' }] }]);
        expect(reporting.primeCollectionColumns).toHaveBeenCalledWith(10);
      });

      it('a failed edit save shows the failure without the rebuild warning', () => {
        reporting.saveColumnCollection.and.returnValue(of({ Error: 'Locked' }));
        component = create({
          collection: { OID: 9, Name: 'ABC_COL', ParentTable: { OID: 1, Name: 'P' }, ChildTable: { OID: 10, Name: 'C' } },
          summary: { CollectionOID: 9, CollectionName: 'ABC_COL', ParentSourceData: 'P^Patient', ChildSourceData: 'C^Visits' },
        });
        component.save();
        expect(modalService.show).toHaveBeenCalledTimes(1);
        expect(lastMessage()).toContain('Locked');
        expect(modalRef.hide).not.toHaveBeenCalled();
      });
    });
  });
});
