import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { of } from 'rxjs';

import { MidasFunctions, SmarTrackRulesIndicatorRestrictions } from 'projects/cm-midas-api';
import { Dictionaries, DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { IndicatorRestrictionsModalComponent } from './indicator-restrictions-modal.component';
import { IndicatorRestrictionsModalTestIds } from './indicator-restrictions-modal.testids';

describe('IndicatorRestrictionsModalComponent', () => {
  let component: IndicatorRestrictionsModalComponent;
  let fixture: ComponentFixture<IndicatorRestrictionsModalComponent>;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let dictionaryService: { getDictionary: jasmine.Spy };

  const terms = [
    { OID: 1, Name: 'Adults only', Category: 'Age' },
    { OID: 2, Name: 'Inpatients', Category: 'Encounter' },
    { OID: 3, Name: 'ICU', Category: 'Location' },
  ];

  const el = <T extends HTMLElement = HTMLElement>(testId: string): T =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`) as T;
  const restriction = (OID: number, Name = ''): SmarTrackRulesIndicatorRestrictions => ({
    IndicatorRestrictions: { OID, Name },
  });

  const setup = (
    init: { restrictions?: SmarTrackRulesIndicatorRestrictions[] | null; readOnly?: boolean; functionCode?: MidasFunctions } = {},
    results: object[] = terms,
  ): void => {
    dictionaryService.getDictionary.and.returnValue(of({ Results: results, ColumnHeaders: ['Name', 'Category'] }));
    fixture = TestBed.createComponent(IndicatorRestrictionsModalComponent);
    component = fixture.componentInstance;
    if ('restrictions' in init) {
      component.restrictions = init.restrictions;
    }
    component.readOnly = init.readOnly ?? false;
    if (init.functionCode) {
      component.functionCode = init.functionCode;
    }
    fixture.detectChanges();
  };

  const search = async (text: string): Promise<void> => {
    const input = el<HTMLInputElement>(IndicatorRestrictionsModalTestIds.search);
    input.value = text;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj<BsModalRef>('BsModalRef', ['hide']);
    dictionaryService = { getDictionary: jasmine.createSpy('getDictionary') };
    await TestBed.configureTestingModule({
      imports: [IndicatorRestrictionsModalComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: DictionaryService, useValue: dictionaryService },
      ],
    })
      .overrideComponent(IndicatorRestrictionsModalComponent, {
        set: { imports: [CommonModule, FormsModule], schemas: [CUSTOM_ELEMENTS_SCHEMA] },
      })
      .compileComponents();
  });

  it('exposes the test ids', () => {
    setup();
    expect(component.testIds).toEqual(IndicatorRestrictionsModalTestIds);
  });

  describe('ngOnInit', () => {
    it('loads every restriction for the function', () => {
      setup({ functionCode: MidasFunctions.STDF });
      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(
        DictionaryEnum.IndicatorRestriction,
        { FunctionCode: MidasFunctions.STDF, MaxToReturn: 10000 },
        false,
      );
      expect(component.allItems).toEqual(terms);
      expect(component.filteredItems).toEqual(terms);
      expect(el(IndicatorRestrictionsModalTestIds.item + '-1').textContent).toContain('Adults only');
      expect(el(IndicatorRestrictionsModalTestIds.item + '-1').textContent).toContain('Age');
      expect(el(IndicatorRestrictionsModalTestIds.item + '-3')).not.toBeNull();
    });

    it('tags each row name and category with its OID', () => {
      setup();
      expect(el(IndicatorRestrictionsModalTestIds.title).textContent).toContain('Select restrictions');
      expect(el(IndicatorRestrictionsModalTestIds.name + '-2').textContent).toBe('Inpatients');
      expect(el(IndicatorRestrictionsModalTestIds.category + '-2').textContent).toBe('Encounter');
      expect(el(IndicatorRestrictionsModalTestIds.empty)).toBeNull();
    });

    it('defaults a missing name or category to blank', () => {
      // parseDictionary itself drops nameless terms, so feed the component one directly.
      spyOn(Dictionaries, 'parseDictionary').and.returnValue([{ OID: 9 }] as ReturnType<
        typeof Dictionaries.parseDictionary
      >);
      setup();
      expect(component.allItems).toEqual([{ OID: 9, Name: '', Category: '' }]);
    });

    it('pre-selects the restrictions already on the indicator', () => {
      setup({ restrictions: [restriction(2), null, {}, restriction(0)] as SmarTrackRulesIndicatorRestrictions[] });
      expect(Array.from(component.selectedOIDs)).toEqual([2]);
      expect(el<HTMLInputElement>(IndicatorRestrictionsModalTestIds.checkbox + '-2').checked).toBeTrue();
      expect(el<HTMLInputElement>(IndicatorRestrictionsModalTestIds.checkbox + '-1').checked).toBeFalse();
    });

    it('tolerates no restrictions', () => {
      setup({ restrictions: null });
      expect(component.selectedOIDs.size).toBe(0);
    });

    it('shows the empty message when nothing is available', () => {
      setup({}, []);
      expect(el(IndicatorRestrictionsModalTestIds.empty).textContent).toContain('No restrictions found');
    });
  });

  describe('applyFilters', () => {
    beforeEach(() => setup());

    it('filters by name, ignoring case', async () => {
      await search('inpat');
      expect(component.filteredItems.map((i) => i.OID)).toEqual([2]);
      expect(el(IndicatorRestrictionsModalTestIds.item + '-1')).toBeNull();
    });

    it('filters by category', () => {
      component.searchText = 'LOCATION';
      component.applyFilters();
      expect(component.filteredItems.map((i) => i.OID)).toEqual([3]);
    });

    it('shows the empty message when nothing matches', async () => {
      await search('zzz');
      expect(component.filteredItems).toEqual([]);
      expect(fixture.nativeElement.textContent).toContain('No restrictions found');
    });

    it('shows everything again once the search is cleared', async () => {
      await search('icu');
      await search('');
      expect(component.filteredItems).toEqual(terms);
    });
  });

  describe('isSelected / toggleItem', () => {
    it('selects and deselects a row on click', () => {
      setup();
      el(IndicatorRestrictionsModalTestIds.item + '-1').click();
      expect(component.isSelected(1)).toBeTrue();
      el(IndicatorRestrictionsModalTestIds.item + '-1').click();
      expect(component.isSelected(1)).toBeFalse();
    });

    it('toggles once when the checkbox itself is clicked', () => {
      setup();
      el(IndicatorRestrictionsModalTestIds.checkbox + '-3').click();
      expect(component.isSelected(3)).toBeTrue();
    });

    it('ignores toggles in inquiry mode', () => {
      setup({ readOnly: true, restrictions: [restriction(2)] });
      el(IndicatorRestrictionsModalTestIds.item + '-1').click();
      el(IndicatorRestrictionsModalTestIds.item + '-2').click();
      expect(component.isSelected(1)).toBeFalse();
      expect(component.isSelected(2)).toBeTrue();
    });
  });

  describe('ok', () => {
    it('returns the selected restrictions and hides', () => {
      setup({ restrictions: [restriction(3)] });
      el(IndicatorRestrictionsModalTestIds.item + '-1').click();
      el(IndicatorRestrictionsModalTestIds.select).click();
      expect(component.value).toEqual([restriction(3, 'ICU'), restriction(1, 'Adults only')]);
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('drops selections that are no longer available', () => {
      setup({ restrictions: [restriction(99), restriction(2)] });
      component.ok();
      expect(component.value).toEqual([restriction(2, 'Inpatients')]);
    });

    it('disables Add restrictions in inquiry mode', () => {
      setup({ readOnly: true });
      expect(el(IndicatorRestrictionsModalTestIds.select).getAttribute('disabled')).toBe('true');
      setup();
      expect(el(IndicatorRestrictionsModalTestIds.select).getAttribute('disabled')).toBeNull();
    });
  });

  describe('close', () => {
    it('returns null and hides on Cancel', () => {
      setup({ restrictions: [restriction(1)] });
      el(IndicatorRestrictionsModalTestIds.cancel).click();
      expect(component.value).toBeNull();
      expect(modalRef.hide).toHaveBeenCalledTimes(1);
    });

    it('returns null and hides on the X', () => {
      setup();
      component.value = [];
      el(IndicatorRestrictionsModalTestIds.close).click();
      expect(component.value).toBeNull();
      expect(modalRef.hide).toHaveBeenCalledTimes(1);
    });
  });
});
