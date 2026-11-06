import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { DataSourcesPanelComponent } from './data-sources-panel.component';

describe('DataSourcesPanelComponent (§6 Phase 3 right rail)', () => {
  let fixture: ComponentFixture<DataSourcesPanelComponent>;
  let component: DataSourcesPanelComponent;

  const ds = (name: string, join: string | undefined = 'equi'): ReporTrackDataSource => ({
    SQLSchema: 'CSQL',
    SQLTableName: name,
    DisplayName: name,
    JoinType: join,
  });

  const create = (sources: ReporTrackDataSource[]): DataSourcesPanelComponent => {
    fixture.componentRef.setInput('sources', sources);
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [DataSourcesPanelComponent] }).compileComponents();
    fixture = TestBed.createComponent(DataSourcesPanelComponent);
  });

  it('isInner reflects the join type (missing JoinType defaults to inner)', () => {
    component = create([ds('A', 'equi'), ds('B', '')]);
    expect(component.isInner(component.sources()[0])).toBeTrue();
    expect(component.isInner(component.sources()[1])).toBeFalse();
  });

  it('canViewLinks is off when the host passes no source list', () => {
    component = create(null);
    expect(component.canViewLinks()).toBeFalse();
  });

  it('canViewLinks is enabled only with more than one source', () => {
    component = create([ds('A')]);
    expect(component.canViewLinks()).toBeFalse();
    component = create([ds('A'), ds('B')]);
    expect(component.canViewLinks()).toBeTrue();
  });
});
