import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormArray, FormControl, FormGroup, UntypedFormArray } from '@angular/forms';
import { RaceEthnicityComponent } from './race-ethnicity.component';
import { HCMService } from 'projects/cm-midas-api';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('RaceEthnicityComponent', () => {
  let component: RaceEthnicityComponent;
  let fixture: ComponentFixture<RaceEthnicityComponent>;

  const mockHCMService = {};

  const mockCmService = {
    updateGridSelection: jasmine.createSpy('updateGridSelection'),
  };

  function createFormWithRows(...rows): any {
    return new FormArray(
      rows.map(
        (row) =>
          new FormGroup({
            Race: new FormControl(row.race),
            RaceEthnicities: new FormArray(
              row.ethnicities.map(
                (e) =>
                  new FormGroup({
                    RaceEthnicity: new FormControl(e.raceEthnicity || { OID: 0, Name: '', Code: '' }),
                    RaceEthnicityName: new FormControl(e.name || ''),
                  })
              )
            ),
          })
      )
    );
  }

  beforeEach(async () => {
    mockCmService.updateGridSelection.calls.reset();

    await TestBed.configureTestingModule({
      imports: [RaceEthnicityComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: HCMService, useValue: mockHCMService },
        { provide: CmCaseManagementService, useValue: mockCmService },
        CMValidators,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RaceEthnicityComponent);
    component = fixture.componentInstance;
    component.theForm = createFormWithRows({
      race: { OID: 1, Name: 'White', Code: 'W' },
      ethnicities: [{ raceEthnicity: { OID: 0, Name: '', Code: '' }, name: '' }],
    });
    component.selectedIndex = 0;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have tableData as empty array', () => {
      expect(component.tableData).toEqual([]);
    });

    it('should have isDataChanged as false', () => {
      expect(component.isDataChanged).toBeFalse();
    });

    it('should have checkData as true', () => {
      expect(component.checkData).toBeTrue();
    });

    it('should have currentindex as null', () => {
      expect(component.currentindex).toBeNull();
    });

    it('should have disableEthnicity as false', () => {
      expect(component.disableEthnicity).toBeFalse();
    });
  });

  describe('ngOnInit', () => {
    it('should call initialConfig and set up tableData and tableParam', () => {
      component.ngOnInit();

      expect(component.tableData.length).toBe(2);
      expect(component.tableData[0].formControl).toBe('Race');
      expect(component.tableData[1].formArray).toBe('RaceEthnicities');
      expect(component.tableParam).toBeDefined();
      expect(component.tableParam.id).toBe('SDOHRaceEthnicityGroups');
    });
  });

  describe('getEthnicity', () => {
    it('should enable ethnicities and set disableEthnicity=false when Code is not empty', () => {
      component.selectedIndex = 0;
      component.race = 1;
      const events = { OID: 1, Code: 'W', Name: 'White' };

      component.getEthnicity(events);

      expect(component.disableEthnicity).toBeFalse();
      expect(component.raceEthnicities).toBe('White');
    });

    it('should set validators when events.Code is not empty', () => {
      component.selectedIndex = 0;
      component.race = 1;
      const validatorSpy = spyOn(component['customValidators'], 'noDuplicateValidator').and.returnValue(() => null);
      const events = { OID: 1, Code: 'W', Name: 'White' };

      component.getEthnicity(events);

      expect(validatorSpy).toHaveBeenCalledWith('RaceEthnicity');
    });

    it('should set isDataChanged and call removeItem when race changes', () => {
      component.selectedIndex = 0;
      component.race = 999; // different from events.OID
      const removeItemSpy = spyOn(component, 'removeItem');
      const events = { OID: 1, Code: 'W', Name: 'White' };

      component.getEthnicity(events);

      expect(component.isDataChanged).toBeTrue();
      expect(removeItemSpy).toHaveBeenCalled();
    });

    it('should not set isDataChanged when race matches events.OID', () => {
      component.selectedIndex = 0;
      component.race = 1;
      component.isDataChanged = false;
      const events = { OID: 1, Code: 'W', Name: 'White' };

      component.getEthnicity(events);

      expect(component.isDataChanged).toBeFalse();
    });

    it('should set this.race from form Race value OID after processing', () => {
      component.selectedIndex = 0;
      const events = { OID: 5, Code: 'A', Name: 'Asian' };

      component.getEthnicity(events);

      expect(component.race).toBe(1); // From form data, not events
    });

    it('should disable ethnicities, clear raceEthnicities, and set disableEthnicity when events.Code is empty', () => {
      component.selectedIndex = 0;
      component.race = 1;
      const removeItemSpy = spyOn(component, 'removeItem');
      const events = { OID: 1, Code: '', Name: '' };

      component.getEthnicity(events);

      expect(removeItemSpy).toHaveBeenCalled();
      expect(component.raceEthnicities).toBe('');
      expect(component.disableEthnicity).toBeTrue();
    });

    it('should call removeItem twice when race changes AND events.Code is empty', () => {
      component.selectedIndex = 0;
      component.race = 999;
      const removeItemSpy = spyOn(component, 'removeItem');
      const events = { OID: 1, Code: '', Name: '' };

      component.getEthnicity(events);

      expect(removeItemSpy).toHaveBeenCalledTimes(2);
      expect(component.isDataChanged).toBeTrue();
      expect(component.disableEthnicity).toBeTrue();
    });

    it('should enable ethnicities when hasraceEthnicities filter result is 0 (not empty string)', () => {
      // All RaceEthnicityName are '' → filter returns length 0
      // 0 !== '' is true, so enable is still called
      component.selectedIndex = 0;
      component.race = 1;
      const events = { OID: 1, Code: 'W', Name: 'White' };
      const fa = (component.theForm as any).controls[0].get('RaceEthnicities') as UntypedFormArray;
      fa.disable();

      component.getEthnicity(events);

      expect(fa.enabled).toBeTrue();
    });

    it('should enable when hasraceEthnicities filter result is > 0', () => {
      component.theForm = createFormWithRows({
        race: { OID: 1, Name: 'White', Code: 'W' },
        ethnicities: [{ raceEthnicity: { OID: 10, Name: 'Hispanic', Code: 'H' }, name: 'Hispanic' }],
      });
      component.selectedIndex = 0;
      component.race = 1;
      const events = { OID: 1, Code: 'W', Name: 'White' };

      component.getEthnicity(events);

      expect(component.disableEthnicity).toBeFalse();
    });

    it('should disable the RaceEthnicities FormArray in the else branch', () => {
      component.selectedIndex = 0;
      component.race = 1;
      const events = { OID: 1, Code: '', Name: '' };

      component.getEthnicity(events);

      const fa = (component.theForm as any).controls[0].get('RaceEthnicities') as UntypedFormArray;
      expect(fa.disabled).toBeTrue();
    });
  });

  describe('validateRace', () => {
    it('should set duplicateValue and setErrors for duplicate OIDs', () => {
      component.theForm = createFormWithRows(
        { race: { OID: 1, Name: 'White', Code: 'W' }, ethnicities: [{ name: '' }] },
        { race: { OID: 1, Name: 'White', Code: 'W' }, ethnicities: [{ name: '' }] }
      );
      component.selectedIndex = 0;

      component.validateRace('Race');

      expect(component.duplicateValue[0]).toBe(1);
      expect(component.duplicateValue[1]).toBe(1);
      const control = (component.theForm as any).controls[0].get('Race');
      expect(control.errors).toEqual({ duplicates: true });
    });

    it('should not set duplicateValue when no duplicates', () => {
      component.theForm = createFormWithRows(
        { race: { OID: 1, Name: 'White', Code: 'W' }, ethnicities: [{ name: '' }] },
        { race: { OID: 2, Name: 'Black', Code: 'B' }, ethnicities: [{ name: '' }] }
      );
      component.selectedIndex = 0;

      component.validateRace('Race');

      expect(component.duplicateValue.length).toBe(0);
    });

    it('should handle rows with undefined OID (first condition fails)', () => {
      component.theForm = createFormWithRows(
        { race: { OID: undefined, Name: '', Code: '' }, ethnicities: [{ name: '' }] },
        { race: { OID: 2, Name: 'Black', Code: 'B' }, ethnicities: [{ name: '' }] }
      );
      component.selectedIndex = 0;

      component.validateRace('Race');

      expect(component.duplicateValue.length).toBe(0);
    });

    it('should handle rows with null Race value', () => {
      component.theForm = createFormWithRows(
        { race: null, ethnicities: [{ name: '' }] },
        { race: { OID: 2, Name: 'Black', Code: 'B' }, ethnicities: [{ name: '' }] }
      );
      component.selectedIndex = 1;

      expect(() => component.validateRace('Race')).not.toThrow();
    });

    it('should mark both duplicate indices in duplicateValue', () => {
      component.theForm = createFormWithRows(
        { race: { OID: 5, Name: 'A', Code: 'A' }, ethnicities: [{ name: '' }] },
        { race: { OID: 3, Name: 'B', Code: 'B' }, ethnicities: [{ name: '' }] },
        { race: { OID: 5, Name: 'A', Code: 'A' }, ethnicities: [{ name: '' }] }
      );
      component.selectedIndex = 0;

      component.validateRace('Race');

      expect(component.duplicateValue[0]).toBe(1);
      expect(component.duplicateValue[2]).toBe(1);
      expect(component.duplicateValue[1]).toBeUndefined();
    });
  });

  describe('removeItem', () => {
    it('should remove all items except the last one', () => {
      const fa = new FormArray([
        new FormControl('a'),
        new FormControl('b'),
        new FormControl('c'),
      ]) as UntypedFormArray;

      component.removeItem(fa, 3);

      expect(fa.length).toBe(1);
    });

    it('should not remove any items when length is 1', () => {
      const fa = new FormArray([new FormControl('a')]) as UntypedFormArray;

      component.removeItem(fa, 1);

      expect(fa.length).toBe(1);
    });

    it('should not remove any items when length is 0', () => {
      const fa = new FormArray([]) as UntypedFormArray;

      component.removeItem(fa, 0);

      expect(fa.length).toBe(0);
    });
  });

  describe('updateSelectedIndex', () => {
    it('should call cmcasemanagement.updateGridSelection with index and gridName', () => {
      component.updateSelectedIndex(2, 'SDOHRaceEthnicityGroups');

      expect(mockCmService.updateGridSelection).toHaveBeenCalledWith(2, 'SDOHRaceEthnicityGroups');
    });
  });

  describe('getSelectedRowIndex', () => {
    it('should set selectedIndex and race from the selected row', () => {
      component.getSelectedRowIndex(0);

      expect(component.selectedIndex).toBe(0);
      expect(component.race).toBe(1);
    });

    it('should set hasraceEthnicities from first RaceEthnicity Code', () => {
      component.getSelectedRowIndex(0);

      expect(component.hasraceEthnicities).toBe('');
    });

    it('should disable RaceEthnicities when hasraceEthnicities is falsy and Race Name is empty', fakeAsync(() => {
      component.theForm = createFormWithRows({
        race: { OID: null, Name: '', Code: '' },
        ethnicities: [{ raceEthnicity: { OID: 0, Name: '', Code: '' }, name: '' }],
      });

      component.getSelectedRowIndex(0);
      tick(20);

      const raceEthnicities = (component.theForm as any).controls[0].get('RaceEthnicities');
      expect(raceEthnicities.disabled).toBeTrue();
    }));

    it('should not disable RaceEthnicities when hasraceEthnicities is truthy', fakeAsync(() => {
      component.theForm = createFormWithRows({
        race: { OID: 1, Name: 'White', Code: 'W' },
        ethnicities: [{ raceEthnicity: { OID: 10, Name: 'Hispanic', Code: 'H' }, name: 'Hispanic' }],
      });

      component.getSelectedRowIndex(0);
      tick(20);

      const raceEthnicities = (component.theForm as any).controls[0].get('RaceEthnicities');
      expect(raceEthnicities.disabled).toBeFalse();
    }));

    it('should not disable RaceEthnicities when Race Name is not empty', fakeAsync(() => {
      // hasraceEthnicities is falsy (Code=''), but Race Name is 'White' (not '')
      component.getSelectedRowIndex(0);
      tick(20);

      const raceEthnicities = (component.theForm as any).controls[0].get('RaceEthnicities');
      expect(raceEthnicities.disabled).toBeFalse();
    }));
  });

  describe('getControls', () => {
    it('should return controls from a FormArray', () => {
      const form = new FormGroup({
        items: new FormArray([new FormControl('a'), new FormControl('b')]),
      });

      const result = component.getControls(form, 'items');

      expect(result.length).toBe(2);
    });

    it('should return undefined when field does not exist', () => {
      const form = new FormGroup({});

      const result = component.getControls(form, 'nonexistent');

      expect(result).toBeUndefined();
    });

    it('should return undefined when form is null', () => {
      const result = component.getControls(null, 'items');

      expect(result).toBeUndefined();
    });
  });

  describe('validationError', () => {
    it('should delegate to Utilities.validationError', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue('Required');
      const field = new FormControl('');

      const result = component.validationError(field);

      expect(spy).toHaveBeenCalledWith(field);
      expect(result).toBe('Required');
    });

    it('should return false when Utilities returns false', () => {
      spyOn(Utilities, 'validationError').and.returnValue(false);

      const result = component.validationError(new FormControl(''));

      expect(result).toBeFalse();
    });
  });

  describe('getNewRow', () => {
    it('should set disableEthnicity to true', () => {
      component.disableEthnicity = false;

      component.getNewRow();

      expect(component.disableEthnicity).toBeTrue();
    });
  });
});
