import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { THIRD_LEVEL_TRAVERSAL_WARNING } from '../../services/field-tree';
import { TraversalAttributeModalComponent } from './traversal-attribute-modal.component';

describe('TraversalAttributeModalComponent (legacy FieldSelectionDialog)', () => {
  const provName = { SQLSchema: 'CSQL', SQLTable: 'Providers', SQLField: 'Name', DisplayName: 'Name', DefaultField: true };
  const provSpec = { SQLSchema: 'CSQL', SQLTable: 'Providers', SQLField: 'Spec', DisplayName: 'Specialty', ForeignKeyTo: 'CSQL.Specialties' };
  const specGroup = { SQLSchema: 'CSQL', SQLTable: 'Specialties', SQLField: 'Grp', DisplayName: 'Group', ForeignKeyTo: 'CSQL.Groups' };
  const grpOwner = { SQLSchema: 'CSQL', SQLTable: 'Groups', SQLField: 'Owner', DisplayName: 'Owner', ForeignKeyTo: 'CSQL.Owners' };

  let reporting: jasmine.SpyObj<ReportingService>;
  let modalRef: jasmine.SpyObj<BsModalRef>;

  const create = (): TraversalAttributeModalComponent => {
    const fixture = TestBed.createComponent(TraversalAttributeModalComponent);
    const component = fixture.componentInstance;
    component.sourceName = 'Patient';
    component.baseField = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'PCP', DisplayName: 'PCP', ForeignKeyTo: 'CSQL.Providers' };
    fixture.detectChanges();
    return component;
  };

  beforeEach(async () => {
    reporting = jasmine.createSpyObj('ReportingService', ['getTraversalSource']);
    reporting.getTraversalSource.and.callFake((fk: string) => {
      const map = {
        'CSQL.Providers': [provName, provSpec],
        'CSQL.Specialties': [specGroup],
        'CSQL.Groups': [grpOwner],
      };
      return of({ SQLTableName: fk, Fields: map[fk] ?? [] });
    });
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    await TestBed.configureTestingModule({
      imports: [TraversalAttributeModalComponent],
      providers: [
        { provide: ReportingService, useValue: reporting },
        { provide: BsModalRef, useValue: modalRef },
      ],
    }).compileComponents();
  });

  it('titles itself "Select field attribute" unless the host passes a title (Ordered By)', () => {
    expect(create().title).toBe('Select field attribute');
    const fixture = TestBed.createComponent(TraversalAttributeModalComponent);
    fixture.componentInstance.title = 'Ordered By';
    fixture.componentInstance.baseField = { SQLSchema: 'CSQL', SQLTable: 'Patient', DisplayName: 'Patient', ForeignKeyTo: 'CSQL.Providers' };
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.mainTitle')?.textContent).toBe('Ordered By');
  });

  it('loads level 0 from the base field ForeignKeyTo and confirms a terminal pick', () => {
    const component = create();
    expect(reporting.getTraversalSource).toHaveBeenCalledWith('CSQL.Providers', 0);
    const out: unknown[] = [];
    component.confirmed.subscribe((chain) => out.push(chain));
    component.pick(provName);
    expect(out).toEqual([[provName]]);
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('descends with the level index and returns the whole chain', () => {
    const component = create();
    component.descend(provSpec);
    expect(reporting.getTraversalSource).toHaveBeenCalledWith('CSQL.Specialties', 1);
    const out: unknown[] = [];
    component.confirmed.subscribe((chain) => out.push(chain));
    component.pick(specGroup);
    expect(out).toEqual([[provSpec, specGroup]]);
  });

  it('warns on a third-level traverse and confirms on the second pick', () => {
    const component = create();
    component.descend(provSpec);
    component.descend(specGroup);
    expect(component.canDescend(grpOwner)).toBeFalse();
    const out: unknown[] = [];
    component.confirmed.subscribe((chain) => out.push(chain));
    component.pick(grpOwner);
    expect(component.warning()).toBe(THIRD_LEVEL_TRAVERSAL_WARNING);
    expect(out).toEqual([]);
    component.pick(grpOwner);
    expect(out).toEqual([[provSpec, specGroup, grpOwner]]);
  });
});
