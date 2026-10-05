import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { OrderByModalComponent } from './order-by-modal.component';
import { FieldTreeSelection } from '../../../field-picker/field-picker.component';
import { OrderType, ReportItemType, SectionName } from '../../../../services/report-canvas-data';

describe('OrderByModalComponent (legacy SQLReporting/OrderBy.vb, §0a R-9)', () => {
  let fixture: ComponentFixture<OrderByModalComponent>;
  let component: OrderByModalComponent;
  let modalService: jasmine.SpyObj<BsModalService>;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let confirmed: Subject<unknown>;
  let onHidden: Subject<void>;
  let showResult: { content: { confirmed: Subject<unknown>; value?: string }; onHidden: Subject<void> };

  const lastName = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'LastName', DisplayName: 'Last Name' };
  const provider = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'PCP', DisplayName: 'PCP', ForeignKeyTo: 'CSQL.Providers' };
  const patient = { SQLSchema: 'CSQL', SQLTableName: 'Patient', DisplayName: 'Patient' };

  const baseReport = (): ReporTrackReport => ({
    DataSources: [],
    ReportItems: [{ OID: 1, Type: ReportItemType.Section, SectionName: SectionName.Details, ContainerReportItemOID: 0 }],
  });

  /** A fresh fixture each call: ngOnInit (which copies `report` into `working`) only runs once per instance. */
  const create = (report = baseReport()): OrderByModalComponent => {
    fixture = TestBed.createComponent(OrderByModalComponent);
    const comp = fixture.componentInstance;
    comp.report = report;
    comp.trees = [patient];
    comp.tempOid = (() => {
      let n = 0;
      return () => --n;
    })();
    fixture.detectChanges();
    return comp;
  };

  beforeEach(async () => {
    confirmed = new Subject();
    onHidden = new Subject();
    showResult = { content: { confirmed }, onHidden };
    modalService = jasmine.createSpyObj('BsModalService', ['show']);
    modalService.show.and.returnValue(showResult as never);
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);

    await TestBed.configureTestingModule({
      imports: [OrderByModalComponent],
      providers: [
        { provide: BsModalService, useValue: modalService },
        { provide: BsModalRef, useValue: modalRef },
      ],
    }).compileComponents();
    component = create();
  });

  it('starts with no ordered sections and not dirty', () => {
    expect(component.ordered()).toEqual([]);
    expect(component.dirty()).toBeFalse();
  });

  it('onFieldPicked on a non-traversable field creates a group section and marks dirty', () => {
    const selection: FieldTreeSelection = { source: patient, sourcePath: [patient], field: lastName };
    component.onFieldPicked(selection);
    expect(component.ordered().length).toBe(1);
    expect(component.dirty()).toBeTrue();
    expect(component.working().DataSources?.length).toBe(1);
  });

  it('onFieldPicked on a traversable field opens the traversal dialog and adds on confirm', () => {
    const selection: FieldTreeSelection = { source: patient, sourcePath: [patient], field: provider };
    component.onFieldPicked(selection);
    expect(modalService.show).toHaveBeenCalled();
    expect(component.ordered().length).toBe(0);
    const nameField = { SQLSchema: 'CSQL', SQLTable: 'Providers', SQLField: 'Name', DisplayName: 'Name' };
    confirmed.next([nameField]);
    expect(component.ordered().length).toBe(1);
  });

  it('fieldName / itemCount read the group section', () => {
    const selection: FieldTreeSelection = { source: patient, sourcePath: [patient], field: lastName };
    component.onFieldPicked(selection);
    const section = component.ordered()[0];
    expect(component.fieldName(section)).toBe('Last Name');
    expect(component.itemCount(section)).toBe(0);
  });

  it('onDirection sets Ascending/Descending on the section', () => {
    const selection: FieldTreeSelection = { source: patient, sourcePath: [patient], field: lastName };
    component.onFieldPicked(selection);
    const section = component.ordered()[0];
    component.onDirection(section, new CustomEvent('x', { detail: '2' }));
    expect(component.ordered()[0].OrderBy).toBe(OrderType.Descending);
    component.onDirection(section, new CustomEvent('x', { detail: '1' }));
    expect(component.ordered()[0].OrderBy).toBe(OrderType.Ascending);
  });

  it('onYyNumber sets SortAsYYNbr from the event detail', () => {
    const selection: FieldTreeSelection = { source: patient, sourcePath: [patient], field: lastName };
    component.onFieldPicked(selection);
    const section = component.ordered()[0];
    component.onYyNumber(section, new CustomEvent('x', { detail: true }));
    expect(component.ordered()[0].SortAsYYNbr).toBeTrue();
  });

  it('move swaps two sections’ precedence and leaves out-of-range moves a no-op', () => {
    component.onFieldPicked({ source: patient, sourcePath: [patient], field: lastName });
    component.onFieldPicked({ source: patient, sourcePath: [patient], field: { ...lastName, SQLField: 'FirstName', DisplayName: 'First Name' } });
    const before = component.ordered().map((s) => s.SectionName);
    component.move(1, -1);
    expect(component.ordered().map((s) => s.SectionName)).toEqual([before[1], before[0]]);
    component.move(0, -1); // already first -> no-op
    expect(component.ordered().map((s) => s.SectionName)).toEqual([before[1], before[0]]);
  });

  it('remove only removes the section when the user confirms Yes', () => {
    component.onFieldPicked({ source: patient, sourcePath: [patient], field: lastName });
    const section = component.ordered()[0];
    component.remove(section);
    showResult.content.value = 'No';
    onHidden.next();
    expect(component.ordered().length).toBe(1);

    component.remove(section);
    showResult.content.value = 'Yes';
    onHidden.next();
    expect(component.ordered().length).toBe(0);
  });

  it('apply emits the working report and hides the modal only when dirty and not readOnly', () => {
    const applied: ReporTrackReport[] = [];
    component.applied.subscribe((r) => applied.push(r));
    component.apply(); // not dirty
    expect(applied.length).toBe(0);

    component.onFieldPicked({ source: patient, sourcePath: [patient], field: lastName });
    component.apply();
    expect(applied.length).toBe(1);
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('apply is blocked when readOnly even if dirty', () => {
    component.onFieldPicked({ source: patient, sourcePath: [patient], field: lastName });
    component.readOnly = true;
    const applied: ReporTrackReport[] = [];
    component.applied.subscribe((r) => applied.push(r));
    component.apply();
    expect(applied.length).toBe(0);
  });

  it('close hides the modal without emitting', () => {
    const applied: ReporTrackReport[] = [];
    component.applied.subscribe((r) => applied.push(r));
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
    expect(applied.length).toBe(0);
  });

  describe('branch coverage', () => {
    const pickField = (field: object, source: object = patient): void =>
      component.onFieldPicked({ source, sourcePath: [source], field } as never);

    it('opens on a missing report and tree list as empty', () => {
      fixture = TestBed.createComponent(OrderByModalComponent);
      component = fixture.componentInstance;
      component.report = null;
      component.trees = null;
      fixture.detectChanges();
      expect(component.working().ReportItems).toEqual([]);
      expect(component.treesSignal()).toEqual([]);
      expect(component.ordered()).toEqual([]);
    });

    it('fieldName is empty for a section without a name', () => {
      expect(component.fieldName({ OID: 1, Type: ReportItemType.Section })).toBe('');
    });

    it('itemCount counts the items inside a group band', () => {
      component = create({
        DataSources: [],
        ReportItems: [
          { OID: 1, Type: ReportItemType.Section, SectionName: SectionName.Details, ContainerReportItemOID: 0 },
          { OID: 2, Type: ReportItemType.Section, SectionName: '--Last Name (Footer)', ContainerReportItemOID: 0, OrderPrecedence: 0 },
          { OID: 3, Type: ReportItemType.FreeText, ContainerReportItemOID: 2 },
          { OID: 4, Type: ReportItemType.FreeText, ContainerReportItemOID: 2 },
        ],
      });
      expect(component.itemCount(component.ordered()[0])).toBe(2);
    });

    it('turning YY-#### ordering off clears SortAsYYNbr', () => {
      pickField(lastName);
      const section = component.ordered()[0];
      component.onYyNumber(section, new CustomEvent('x', { detail: true }));
      component.onYyNumber(section, new CustomEvent('x', { detail: false }));
      expect(component.ordered()[0].SortAsYYNbr).toBeFalse();
    });

    it('moves a band down, and refuses moving the last band further down', () => {
      pickField(lastName);
      pickField({ ...lastName, SQLField: 'FirstName', DisplayName: 'First Name' });
      const before = component.ordered().map((s) => s.SectionName);
      component.move(0, 1);
      const after = component.ordered().map((s) => s.SectionName);
      expect(after).toEqual([before[1], before[0]]);
      component.move(1, 1);
      expect(component.ordered().map((s) => s.SectionName)).toEqual(after);
    });

    it('marks a placed field of the same name as ordered too', () => {
      component = create({
        DataSources: [],
        ReportItems: [
          { OID: 1, Type: ReportItemType.Section, SectionName: SectionName.Details, ContainerReportItemOID: 0 },
          { OID: 5, Type: ReportItemType.SqlDataField, DisplayName: 'Last Name', ContainerReportItemOID: 1, OrderBy: OrderType.None },
          { OID: 6, Type: ReportItemType.SqlDataField, DisplayName: 'Other', ContainerReportItemOID: 1, OrderBy: OrderType.None },
        ],
      });
      pickField(lastName);
      const items = component.working().ReportItems;
      expect(items.find((i) => i.OID === 5).OrderBy).toBe(OrderType.Ascending);
      expect(items.find((i) => i.OID === 6).OrderBy).toBe(OrderType.None);
    });

    it('carries a YY-#### field format onto its band', () => {
      pickField({ ...lastName, YYNbrFormat: true });
      expect(component.ordered()[0].YYNbrFormat).toBeTrue();
    });

    it('a field source already listed is not added twice', () => {
      component = create({ ...baseReport(), DataSources: [patient] });
      pickField(lastName);
      expect(component.working().DataSources.length).toBe(1);
    });

    it('names the traversal dialog\'s source "" when it has no display name', () => {
      pickField(provider, { ...patient, DisplayName: undefined });
      const options = modalService.show.calls.mostRecent().args[1] as unknown as { initialState: { sourceName: string } };
      expect(options.initialState.sourceName).toBe('');
    });

    it('a dismissed remove prompt removes nothing', () => {
      pickField(lastName);
      component.remove(component.ordered()[0]);
      showResult.content.value = undefined;
      onHidden.next();
      expect(component.ordered().length).toBe(1);
    });

    it('ngOnDestroy completes the applied emitter', () => {
      let completed = false;
      component.applied.subscribe({ complete: () => (completed = true) });
      component.ngOnDestroy();
      expect(completed).toBeTrue();
    });
  });
});
