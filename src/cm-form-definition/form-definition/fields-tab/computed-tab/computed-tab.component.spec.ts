import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ComputedTabComponent } from './computed-tab.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';

describe('ComputedTabComponent', () => {
  let component: ComputedTabComponent;
  let fixture: ComponentFixture<ComputedTabComponent>;
  let fieldTabService: { workId: number; getComputedGroup: () => FormGroup; setComputedMenuItems: () => unknown[] };

  const row = (field: string | null = 'F1'): FormGroup =>
    new FormGroup({ ReferenceField: new FormControl(field, Validators.required), Weight: new FormControl('1') });

  const build = (rows: FormGroup[]): void => {
    component.definitionGridData = new FormGroup({ ComputedFields: new FormArray(rows) });
    fixture.detectChanges();
  };

  beforeEach(async () => {
    fieldTabService = {
      workId: 42,
      getComputedGroup: () => row(null),
      setComputedMenuItems: () => [{ key: 'Delete' }],
    };
    await TestBed.configureTestingModule({
      declarations: [ComputedTabComponent],
      imports: [ReactiveFormsModule],
      providers: [{ provide: FieldTabService, useValue: fieldTabService }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ComputedTabComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => sessionStorage.removeItem('MidasUser'));

  describe('ngOnInit', () => {
    it('builds the lookup id from the session and keeps existing rows', () => {
      sessionStorage.setItem('MidasUser', JSON.stringify({ SessionID: 'S1' }));
      build([row()]);
      expect(component.lookUpID).toBe('S1.42');
      expect(component.computedTab.length).toBe(1);
      expect(component.addRowDisabled).toBeFalse();
    });

    it('falls back to an empty user and seeds one row on an empty table', () => {
      sessionStorage.removeItem('MidasUser');
      build([]);
      expect(component.lookUpID).toBe('undefined.42');
      expect(component.computedTab.length).toBe(1);
      expect(component.addRowDisabled).toBeTrue();
    });

    it('tracks the table validity on status changes', () => {
      build([row()]);
      const markForCheck = spyOn(component['cdRef'], 'markForCheck');
      component.computedTab.at(0).get('ReferenceField').setValue(null);
      expect(component.addRowDisabled).toBeTrue();
      component.computedTab.at(0).get('ReferenceField').setValue('F2');
      expect(component.addRowDisabled).toBeFalse();
      expect(markForCheck).toHaveBeenCalled();
    });

    it('tolerates a grid without ComputedFields', () => {
      component.definitionGridData = new FormGroup({});
      component.ngOnInit();
      expect(component.computedTab).toBeNull();
      expect(component.addRowDisabled).toBeFalse();
    });
  });

  it('delegates validationError to Utilities', () => {
    spyOn(Utilities, 'validationError').and.returnValue('err' as never);
    const control = new FormControl('');
    expect(component.validationError(control) as unknown).toBe('err');
    expect(Utilities.validationError).toHaveBeenCalledWith(control);
  });

  it('addRow pushes a fresh group from the service', () => {
    build([row()]);
    component.addRow();
    expect(component.computedTab.length).toBe(2);
  });

  describe('onHeaderMenu', () => {
    beforeEach(() => build([row('A'), row('B')]));

    it('deletes the row on Delete', () => {
      const detect = spyOn(component['cdRef'], 'detectChanges');
      component.onHeaderMenu({ detail: 'Delete' }, 0);
      expect(component.computedTab.length).toBe(1);
      expect(component.computedTab.at(0).get('ReferenceField').value).toBe('B');
      expect(detect).toHaveBeenCalled();
    });

    it('ignores any other menu item', () => {
      component.onHeaderMenu({ detail: 'Clone' }, 0);
      expect(component.computedTab.length).toBe(2);
    });
  });

  describe('setHeaderItems', () => {
    beforeEach(() => build([row()]));

    it('right-aligns the inner contextual menu and loads the menu items', () => {
      const host = document.createElement('div');
      const menu = document.createElement('div') as HTMLElement & { directionalHint?: string };
      host.appendChild(menu);
      const detect = spyOn(component['cdRef'], 'detectChanges');
      component.setHeaderItems(host);
      expect(menu.directionalHint).toBe('bottom-end');
      expect(component.computedContextList).toEqual([{ key: 'Delete' }]);
      expect(detect).toHaveBeenCalled();
    });

    it('still loads the menu items without a host element', () => {
      component.setHeaderItems();
      expect(component.computedContextList).toEqual([{ key: 'Delete' }]);
    });
  });
});
