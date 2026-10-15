import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';

import { SmarTrackRules, SmarTrackRulesQualifyingConditions } from 'projects/cm-midas-api';
import { IndicatorRateInfoModalComponent } from './indicator-rate-info-modal.component';
import { IndicatorRateInfoModalTestIds } from './indicator-rate-info-modal.testids';

type Cond = SmarTrackRulesQualifyingConditions;

describe('IndicatorRateInfoModalComponent', () => {
  let component: IndicatorRateInfoModalComponent;
  let fixture: ComponentFixture<IndicatorRateInfoModalComponent>;
  let modalRef: jasmine.SpyObj<BsModalRef>;

  const q = <T extends HTMLElement = HTMLElement>(selector: string): T =>
    fixture.nativeElement.querySelector(selector) as T;
  const qa = (selector: string): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(selector));
  const byId = <T extends HTMLElement = HTMLElement>(testId: string): T => q<T>(`[data-testid="${testId}"]`);

  const setup = (data: SmarTrackRules | null, indicatorCode = ''): void => {
    fixture = TestBed.createComponent(IndicatorRateInfoModalComponent);
    component = fixture.componentInstance;
    component.indicatorName = 'Falls rate';
    component.indicatorCode = indicatorCode;
    component.indicatorData = data;
    fixture.detectChanges();
  };

  /** Builds a single-condition rule and returns the badges it renders. */
  const badgesFor = (cond: Partial<Cond>): string[] => {
    setup({ QualifyingConditions: [{ Variable: { Name: 'Unit' }, ...cond } as Cond] } as SmarTrackRules);
    return component.conditions[0].badges;
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj<BsModalRef>('BsModalRef', ['hide']);
    await TestBed.configureTestingModule({
      imports: [IndicatorRateInfoModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
    }).compileComponents();
  });

  it('exposes the test ids', () => {
    setup(null);
    expect(component.testIds).toEqual(IndicatorRateInfoModalTestIds);
  });

  describe('ngOnInit', () => {
    it('shows the empty message when there is no indicator data', () => {
      setup(null);
      expect(component.hasDetails).toBeFalse();
      expect(component.code).toBe('');
      expect(byId(IndicatorRateInfoModalTestIds.name).textContent).toContain('Falls rate');
      expect(byId(IndicatorRateInfoModalTestIds.empty).textContent).toContain('No details available for this indicator.');
      expect(q('.rate-info-fields')).toBeNull();
    });

    it('shows the rule code, type and active status', () => {
      setup({ Code: 'IND1', TypeOfRule: 'Rate', Active: true } as SmarTrackRules, 'FALLBACK');
      expect(component.hasDetails).toBeTrue();
      expect(component.code).toBe('IND1');
      expect(component.ruleType).toBe('Rate');
      expect(component.isActive).toBeTrue();
      expect(byId<HTMLInputElement>(IndicatorRateInfoModalTestIds.code).value).toBe('IND1');
      expect(byId<HTMLInputElement>(IndicatorRateInfoModalTestIds.type).value).toBe('Rate');
      expect(byId(IndicatorRateInfoModalTestIds.status).textContent.trim()).toBe('Active');
      expect(byId(IndicatorRateInfoModalTestIds.status).classList).toContain('rate-info-status--active');
      expect(byId(IndicatorRateInfoModalTestIds.empty)).toBeNull();
    });

    it('falls back to the passed indicator code, then to dashes', () => {
      setup({} as SmarTrackRules, 'FALLBACK');
      expect(component.code).toBe('FALLBACK');
      setup({} as SmarTrackRules);
      expect(component.code).toBe('--');
      expect(component.ruleType).toBe('--');
    });

    it('shows Inactive unless Active is exactly true', () => {
      setup({ Active: false } as SmarTrackRules);
      expect(component.isActive).toBeFalse();
      expect(byId(IndicatorRateInfoModalTestIds.status).textContent.trim()).toBe('Inactive');
      expect(byId(IndicatorRateInfoModalTestIds.status).classList).not.toContain('rate-info-status--active');
    });

    it('has no conditions when the rule has none', () => {
      setup({} as SmarTrackRules);
      expect(component.conditions).toEqual([]);
      expect(qa('.rate-info-condition-row').length).toBe(0);
    });

    it('skips empty rows and rows without a variable name', () => {
      setup({
        QualifyingConditions: [null, {}, { Variable: {} }, { Variable: { Name: '' } }, { Variable: { Name: 'Unit' } }],
      } as unknown as SmarTrackRules);
      expect(component.conditions.map((c) => c.variable)).toEqual(['Unit']);
    });

    it('maps the logical operators, dropping None and missing ones', () => {
      setup({
        QualifyingConditions: [
          { Variable: { Name: 'A' }, LogicalOperator: 'And' },
          { Variable: { Name: 'B' }, LogicalOperator: 'None' },
          { Variable: { Name: 'C' } },
        ],
      } as unknown as SmarTrackRules);
      expect(component.conditions.map((c) => c.logicalOperator)).toEqual(['And', '', '']);
    });

    it('renders one row per condition with pills and the operators between them', () => {
      setup({
        QualifyingConditions: [
          { Variable: { Name: 'A' }, LogicalOperator: 'And' },
          { Variable: { Name: 'B' }, LogicalOperator: 'None' },
          { Variable: { Name: 'C' }, LogicalOperator: 'Or' },
        ],
      } as unknown as SmarTrackRules);
      const rows = qa('.rate-info-condition-row');
      expect(rows.length).toBe(3);
      const pills = rows[0].querySelectorAll('cm-logic-pill');
      expect(pills.length).toBe(2);
      expect(pills[0].textContent).toContain('A');
      expect(pills[1].textContent).toContain('Is Entered');
      // The last row's operator is never shown, nor is a dropped one.
      expect(qa('.rate-info-operator').map((o) => o.textContent.trim())).toEqual(['And']);
    });

    it('tags each condition row, pill and operator with its index', () => {
      setup({
        QualifyingConditions: [
          { Variable: { Name: 'A' }, LogicalOperator: 'And', ConditionValues: [{ Value: { Name: 'ICU' } }] },
          { Variable: { Name: 'B' } },
        ],
      } as unknown as SmarTrackRules);
      expect(byId(IndicatorRateInfoModalTestIds.conditions)).not.toBeNull();
      expect(byId(IndicatorRateInfoModalTestIds.condition + '-1')).toBe(qa('.rate-info-condition-row')[1]);
      expect(byId(IndicatorRateInfoModalTestIds.variable + '-0').textContent).toContain('A');
      expect(byId(IndicatorRateInfoModalTestIds.badge + '-0-0').textContent).toContain('Has Value');
      expect(byId(IndicatorRateInfoModalTestIds.badge + '-0-1').textContent).toContain('ICU');
      expect(byId(IndicatorRateInfoModalTestIds.badge + '-1-0').textContent).toContain('Is Entered');
      expect(byId(IndicatorRateInfoModalTestIds.operator + '-0').textContent.trim()).toBe('And');
      expect(byId(IndicatorRateInfoModalTestIds.operator + '-1')).toBeNull();
    });
  });

  describe('condition badges', () => {
    it('shows Is Not Entered for a missing-data check', () => {
      expect(badgesFor({ CheckIfDataMissing: true, ConditionValues: [{ Value: { Name: 'X' } }] })).toEqual([
        'Is Not Entered',
      ]);
    });

    it('shows Is Not Entered for an unless condition without values', () => {
      expect(badgesFor({ UnlessCondition: true })).toEqual(['Is Not Entered']);
      expect(badgesFor({ UnlessCondition: true, ConditionValues: [] })).toEqual(['Is Not Entered']);
    });

    it('shows Is Like for a value-less like condition', () => {
      expect(badgesFor({ IsLike: true })).toEqual(['Is Like']);
      expect(badgesFor({ ConditionType: 'IsLike' } as Partial<Cond>)).toEqual(['Is Like']);
    });

    it('shows Is Entered for a value-less condition', () => {
      expect(badgesFor({})).toEqual(['Is Entered']);
    });

    it('shows Has Value with the cleaned values', () => {
      expect(
        badgesFor({ ConditionValues: [{ Value: { Name: '=[3 West]' } }, { Value: { Name: 'ICU' } }] }),
      ).toEqual(['Has Value', '3 West', 'ICU']);
    });

    it('drops values that render empty', () => {
      expect(badgesFor({ ConditionValues: [{ Value: { Name: '' } }, {}, { Value: { Name: 'ICU' } }] })).toEqual([
        'Has Value',
        'ICU',
      ]);
    });

    it('shows Does Not Have Value for unless and not conditions', () => {
      expect(badgesFor({ UnlessCondition: true, ConditionValues: [{ Value: { Name: 'ICU' } }] })).toEqual([
        'Does Not Have Value',
        'ICU',
      ]);
      expect(badgesFor({ NotCondition: true, ConditionValues: [{ Value: { Name: 'ICU' } }] })).toEqual([
        'Does Not Have Value',
        'ICU',
      ]);
    });

    it('shows Is Like with the like patterns', () => {
      expect(badgesFor({ IsLike: true, ConditionValues: [{ IsLikeValue: 'FALL*' }, {}] })).toEqual([
        'Is Like',
        'FALL*',
      ]);
      expect(
        badgesFor({ ConditionType: 'IsLike', ConditionValues: [{ IsLikeValue: 'X*' }] } as Partial<Cond>),
      ).toEqual(['Is Like', 'X*']);
    });

    it('shows the external value of a set-of-codes item', () => {
      const setItems = [
        { InternalValue: 'M', ExternalValue: 'Male' },
        { InternalValue: 'U', ExternalValue: '' },
      ];
      expect(
        badgesFor({
          ConditionType: 'SetOfCodes',
          SetItems: setItems,
          ConditionValues: [{ Value: { Name: '=M' } }, { Value: { Name: 'U' } }, { Value: { Name: 'Z' } }, {}],
        } as unknown as Partial<Cond>),
      ).toEqual(['Has Value', 'Male', 'U', 'Z']);
    });

    it('treats a set of codes without items like a plain value', () => {
      expect(
        badgesFor({
          ConditionType: 'SetOfCodes',
          SetItems: [],
          ConditionValues: [{ Value: { Name: '=[M]' } }],
        } as unknown as Partial<Cond>),
      ).toEqual(['Has Value', 'M']);
    });

    describe('elapsed combos', () => {
      const elapsed = (...values: object[]): string[] =>
        badgesFor({ ElapsedCombo: true, ConditionValues: values } as Partial<Cond>);

      it('formats days and hours after the attribute', () => {
        expect(
          elapsed({ ElapsedComboAttribute: ' Admit ', ElapsedComboDays: 2, ElapsedComboHours: '4' }),
        ).toEqual(['Has Value', 'Admit 2 days, 4 hours']);
      });

      it('formats days alone', () => {
        expect(elapsed({ ElapsedComboDays: 3 })).toEqual(['Has Value', '3 days']);
        expect(elapsed({ ElapsedComboDays: 3, ElapsedComboHours: '0' })).toEqual(['Has Value', '3 days']);
      });

      it('formats hours alone', () => {
        expect(elapsed({ ElapsedComboAttribute: 'Admit', ElapsedComboDays: 0, ElapsedComboHours: '1.5' })).toEqual([
          'Has Value',
          'Admit 1.5 hours',
        ]);
      });

      it('shows just the attribute without a duration', () => {
        expect(elapsed({ ElapsedComboAttribute: 'Admit' })).toEqual(['Has Value', 'Admit ']);
      });

      it('drops an entirely empty combo', () => {
        expect(elapsed({ ElapsedComboAttribute: '  ' }, { ElapsedComboDays: 1 })).toEqual(['Has Value', '1 days']);
      });
    });
  });

  describe('close', () => {
    beforeEach(() => setup(null));

    it('hides on the footer Close button', () => {
      byId(IndicatorRateInfoModalTestIds.closeButton).click();
      expect(modalRef.hide).toHaveBeenCalledTimes(1);
    });

    it('hides on a click of the X icon', () => {
      byId(IndicatorRateInfoModalTestIds.close).click();
      expect(modalRef.hide).toHaveBeenCalledTimes(1);
    });

    it('hides on Enter on the X icon', () => {
      byId(IndicatorRateInfoModalTestIds.close).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      expect(modalRef.hide).toHaveBeenCalledTimes(1);
    });

    it('hides on Space on the X icon without scrolling the page', () => {
      const event = new KeyboardEvent('keydown', { key: ' ', cancelable: true });
      byId(IndicatorRateInfoModalTestIds.close).dispatchEvent(event);
      expect(event.defaultPrevented).toBeTrue();
      expect(modalRef.hide).toHaveBeenCalledTimes(1);
    });
  });
});
