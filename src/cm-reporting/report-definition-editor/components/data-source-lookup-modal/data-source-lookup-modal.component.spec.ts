import { Component, forwardRef, Input, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { DataSourceLookupModalComponent, DataSourceLookupResult } from './data-source-lookup-modal.component';

/**
 * Stand-in for `cm-dictionary`, whose real lookup injects DictionaryService -> CoreService. This suite drives the
 * pick through the `dataSource` FormControl directly, so a bare value accessor is all the template needs.
 */
@Component({
  selector: 'cm-dictionary',
  template: '',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StubDictionaryComponent), multi: true }],
})
class StubDictionaryComponent implements ControlValueAccessor {
  @Input() readonly: boolean;
  @Input() cmclass: string;
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
  setDisabledState(): void {}
}

describe('DataSourceLookupModalComponent ("Add data source", legacy ReporTrack.vb Modules/Dicts tab)', () => {
  let fixture: ComponentFixture<DataSourceLookupModalComponent>;
  let component: DataSourceLookupModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let reporting: jasmine.SpyObj<ReportingService>;

  const patient: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Patient', DisplayName: 'Patient' };

  const create = (overrides: Partial<DataSourceLookupModalComponent> = {}): DataSourceLookupModalComponent => {
    fixture = TestBed.createComponent(DataSourceLookupModalComponent);
    const comp = fixture.componentInstance;
    comp.includeModules = true;
    comp.includeDictionaries = false;
    Object.assign(comp, overrides);
    fixture.detectChanges();
    return comp;
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    reporting = jasmine.createSpyObj('ReportingService', ['primeDataSourceLookup', 'getDataSourceFromLookup']);
    reporting.primeDataSourceLookup.and.returnValue(of(undefined));
    reporting.getDataSourceFromLookup.and.returnValue(of(patient));

    await TestBed.configureTestingModule({
      imports: [DataSourceLookupModalComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: ReportingService, useValue: reporting },
      ],
    })
      .overrideComponent(DataSourceLookupModalComponent, {
        remove: { imports: [CmCoreModule] },
        add: { imports: [StubDictionaryComponent] },
      })
      .compileComponents();
    component = create();
  });

  it('primes the lookup on init with the initial Modules/Dictionaries flags', () => {
    expect(reporting.primeDataSourceLookup).toHaveBeenCalledWith(true, false, '');
    expect(component.priming()).toBeFalse();
  });

  it('passes the report name so the server primes the list for the report SQL type', () => {
    reporting.primeDataSourceLookup.calls.reset();
    create({ reportName: 'RPT_KB' });
    expect(reporting.primeDataSourceLookup).toHaveBeenCalledWith(true, false, 'RPT_KB');
  });

  it('onModulesChanged / onDictionariesChanged re-prime and clear the current pick', () => {
    component.dataSource.setValue({ OID: 5, Code: '', Name: 'X' });
    reporting.primeDataSourceLookup.calls.reset();
    component.onDictionariesChanged(new CustomEvent('x', { detail: true }));
    expect(reporting.primeDataSourceLookup).toHaveBeenCalledWith(true, true, '');
    expect(component.dataSource.value?.OID).toBe(0);
  });

  it('reports a priming failure', () => {
    reporting.primeDataSourceLookup.and.returnValue(throwError(() => new Error('boom')));
    component.onModulesChanged(new CustomEvent('x', { detail: false }));
    expect(component.errorMessage()).toBe('Unable to load the data source list.');
    expect(component.priming()).toBeFalse();
  });

  it('pickError requires a pick only after submit', () => {
    expect(component.pickError()).toBe('');
    component.add();
    expect(component.pickError()).toBe('Required');
  });

  it('add resolves the picked term through the lookup and emits the full source tree', () => {
    component.dataSource.setValue({ OID: 9, Code: '', Name: 'Patient' });
    const added: DataSourceLookupResult[] = [];
    component.added.subscribe((r) => added.push(r));
    component.add();
    expect(reporting.getDataSourceFromLookup).toHaveBeenCalledWith(9);
    expect(added).toEqual([{ dataSource: patient, includeModules: true, includeDictionaries: false }]);
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('add reports a resolve failure (empty result or server error) without closing', () => {
    reporting.getDataSourceFromLookup.and.returnValue(of({} as ReporTrackDataSource));
    component.dataSource.setValue({ OID: 9, Code: '', Name: 'Patient' });
    component.add();
    expect(component.errorMessage()).toBe('The selected data source could not be loaded.');
    expect(modalRef.hide).not.toHaveBeenCalled();

    reporting.getDataSourceFromLookup.and.returnValue(throwError(() => new Error('boom')));
    component.add();
    expect(component.errorMessage()).toBe('The selected data source could not be loaded.');
  });

  it('add is a no-op while priming or resolving', () => {
    component = create();
    component.priming.set(true);
    component.dataSource.setValue({ OID: 9, Code: '', Name: 'Patient' });
    const added: DataSourceLookupResult[] = [];
    component.added.subscribe((r) => added.push(r));
    component.add();
    expect(added.length).toBe(0);
  });

  it('close hides without emitting', () => {
    const added: DataSourceLookupResult[] = [];
    component.added.subscribe((r) => added.push(r));
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
    expect(added.length).toBe(0);
  });

  describe('branch coverage', () => {
    const collect = (): DataSourceLookupResult[] => {
      const added: DataSourceLookupResult[] = [];
      component.added.subscribe((r) => added.push(r));
      return added;
    };

    it('takes the host\'s remembered checkbox state, coercing missing values to booleans', () => {
      reporting.primeDataSourceLookup.calls.reset();
      component = create({ includeModules: undefined, includeDictionaries: true });
      expect(component.modules()).toBeFalse();
      expect(component.dictionaries()).toBeTrue();
      expect(reporting.primeDataSourceLookup).toHaveBeenCalledWith(false, true, '');
    });

    it('unticking a checkbox re-primes with the flag off', () => {
      reporting.primeDataSourceLookup.calls.reset();
      component.onModulesChanged(new CustomEvent('x', { detail: false }));
      expect(component.modules()).toBeFalse();
      expect(reporting.primeDataSourceLookup).toHaveBeenCalledWith(false, false, '');
      component.onDictionariesChanged(new CustomEvent('x', { detail: undefined }));
      expect(component.dictionaries()).toBeFalse();
    });

    it('a successful re-prime clears an earlier priming error', () => {
      reporting.primeDataSourceLookup.and.returnValue(throwError(() => new Error('boom')));
      component.onModulesChanged(new CustomEvent('x', { detail: true }));
      expect(component.errorMessage()).not.toBe('');
      reporting.primeDataSourceLookup.and.returnValue(of(undefined));
      component.onModulesChanged(new CustomEvent('x', { detail: true }));
      expect(component.errorMessage()).toBe('');
    });

    it('pickError accepts an OID that arrives as a string, and treats an empty value as no pick', () => {
      component.submitted.set(true);
      component.dataSource.setValue({ OID: '7' as unknown as number, Code: '', Name: 'X' });
      expect(component.pickError()).toBe('');
      component.dataSource.setValue(null);
      expect(component.pickError()).toBe('Required');
    });

    it('add resolves a string OID as a number', () => {
      component.dataSource.setValue({ OID: '9' as unknown as number, Code: '', Name: 'Patient' });
      component.add();
      expect(reporting.getDataSourceFromLookup).toHaveBeenCalledWith(9);
    });

    it('add does nothing without a pick, and marks the form submitted', () => {
      const added = collect();
      component.dataSource.setValue(null);
      component.add();
      expect(reporting.getDataSourceFromLookup).not.toHaveBeenCalled();
      expect(component.submitted()).toBeTrue();
      expect(added.length).toBe(0);
    });

    it('add is a no-op while an earlier pick is still resolving', () => {
      const added = collect();
      component.resolving.set(true);
      component.dataSource.setValue({ OID: 9, Code: '', Name: 'Patient' });
      component.add();
      expect(reporting.getDataSourceFromLookup).not.toHaveBeenCalled();
      expect(added.length).toBe(0);
    });

    it('add treats a null lookup result as not loaded and clears resolving', () => {
      reporting.getDataSourceFromLookup.and.returnValue(of(null));
      component.dataSource.setValue({ OID: 9, Code: '', Name: 'Patient' });
      component.add();
      expect(component.errorMessage()).toBe('The selected data source could not be loaded.');
      expect(component.resolving()).toBeFalse();
    });

    it('add reports the checkbox state the user ended on', () => {
      component.onDictionariesChanged(new CustomEvent('x', { detail: true }));
      component.dataSource.setValue({ OID: 9, Code: '', Name: 'Patient' });
      const added = collect();
      component.add();
      expect(added[0]).toEqual({ dataSource: patient, includeModules: true, includeDictionaries: true });
    });
  });
});
