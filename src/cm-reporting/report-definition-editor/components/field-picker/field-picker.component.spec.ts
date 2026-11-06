import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { fieldKey, pickDisplayName, pickKeys, searchFields } from '../../services/field-tree';
import { FieldPickerComponent, FieldTreeSelection } from './field-picker.component';

describe('FieldPickerComponent (Phase 6, D-36 / D-37)', () => {
  const lastName = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'LastName', DisplayName: 'Last Name' };
  const provider = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'PCP', DisplayName: 'PCP', ForeignKeyTo: 'CSQL.Providers' };
  const deep = { SQLSchema: 'CSQL_Patient_Visits', SQLTable: 'Notes', SQLField: 'Text', DisplayName: 'Note Text' };
  const trees: ReporTrackDataSource[] = [
    {
      SQLSchema: 'CSQL',
      SQLTableName: 'Patient',
      DisplayName: 'Patient',
      FilemanFileNumber: 70,
      Fields: [lastName, provider],
      ChildDataSources: [
        {
          SQLSchema: 'CSQL_Patient',
          SQLTableName: 'Visits',
          DisplayName: 'Visits',
          FilemanFileNumber: 70.01,
          ChildDataSources: [{ SQLSchema: 'CSQL_Patient_Visits', SQLTableName: 'Notes', DisplayName: 'Notes', FilemanFileNumber: 70.011, Fields: [deep] }],
        },
      ],
    },
    { SQLSchema: 'CSQL_X', SQLTableName: 'Sub', DisplayName: 'Orphan sub-file', FilemanFileNumber: 12.5 },
  ];

  let fixture: ComponentFixture<FieldPickerComponent>;
  let component: FieldPickerComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [FieldPickerComponent] }).compileComponents();
    fixture = TestBed.createComponent(FieldPickerComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('trees', trees);
    fixture.componentRef.setInput('placedKeys', new Set([fieldKey(lastName), fieldKey(provider)]));
    fixture.detectChanges();
  });

  it('lists only whole-number files at the root', () => {
    expect(component.roots().map((r) => r.DisplayName)).toEqual(['Patient']);
  });

  it('really disables a placed field, but keeps a placed traversal field pickable', () => {
    expect(component.isDisabled(lastName)).toBeTrue();
    expect(component.isDisabled(provider)).toBeFalse();
    const picks: FieldTreeSelection[] = [];
    component.picked.subscribe((p) => picks.push(p));
    component.onFieldClicked(trees[0], [trees[0]], lastName);
    component.onFieldClicked(trees[0], [trees[0]], provider);
    expect(picks.map((p) => p.field.SQLField)).toEqual(['PCP']);
  });

  it('opens sources to any depth', () => {
    component.toggleSource(trees[0], true);
    component.toggleSource(trees[0].ChildDataSources[0], true);
    component.toggleSource(trees[0].ChildDataSources[0].ChildDataSources[0], true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('sympl-tree-list-item').length).toBeGreaterThan(4);
  });

  it('searches every level flat with a breadcrumb', () => {
    const results = searchFields(component.roots(), 'note');
    expect(results.length).toBe(1);
    expect(results[0].breadcrumb).toBe('Patient › Visits › Notes');
  });

  it('builds legacy hop strings and display names', () => {
    const pick = { source: trees[0], sourcePath: [trees[0]], fields: [provider, { SQLSchema: 'CSQL', SQLTable: 'Providers', SQLField: 'Name', DisplayName: 'Name' }] };
    expect(pickKeys(pick)).toEqual(['CSQL.Patient.PCP', 'CSQL.Providers.Name']);
    expect(pickDisplayName(pick)).toBe('PCP Name');
  });
});
