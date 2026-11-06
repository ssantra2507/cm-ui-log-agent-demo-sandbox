import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';

import { Dictionary, MidasFunctions, SmarTrackRulesIndicatorRestrictions } from 'projects/cm-midas-api';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { RestrictionMultiselectComponent } from './restriction-multiselect.component';

describe('RestrictionMultiselectComponent', () => {
  let component: RestrictionMultiselectComponent;
  let fixture: ComponentFixture<RestrictionMultiselectComponent>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let onHide: Subject<unknown>;
  let emitted: SmarTrackRulesIndicatorRestrictions[][];

  const restriction = (OID: number, Name = ''): SmarTrackRulesIndicatorRestrictions => ({
    IndicatorRestrictions: { OID, Name },
  });

  const q = <T extends HTMLElement = HTMLElement>(selector: string): T =>
    fixture.nativeElement.querySelector(selector) as T;
  const qAll = (selector: string): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(selector));

  const setInputs = (inputs: Record<string, unknown>): void => {
    Object.entries(inputs).forEach(([key, value]) => fixture.componentRef.setInput(key, value));
    fixture.detectChanges();
  };

  /** Makes modalService.show return a ref whose content is the given object. */
  const mockModal = (content: unknown, withOnHide = true): BsModalRef => {
    const ref = { content, onHide: withOnHide ? onHide : undefined } as unknown as BsModalRef;
    modalService.show.and.returnValue(ref);
    return ref;
  };

  beforeEach(async () => {
    modalService = jasmine.createSpyObj<BsModalService>('BsModalService', ['show']);
    onHide = new Subject<unknown>();
    emitted = [];

    await TestBed.configureTestingModule({
      imports: [RestrictionMultiselectComponent],
      providers: [{ provide: BsModalService, useValue: modalService }],
    })
      .overrideComponent(RestrictionMultiselectComponent, {
        set: { imports: [CommonModule], schemas: [CUSTOM_ELEMENTS_SCHEMA] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(RestrictionMultiselectComponent);
    component = fixture.componentInstance;
    component.restrictionsChanged.subscribe((v) => emitted.push(v));
    fixture.detectChanges();
  });

  describe('defaults', () => {
    it('uses default input values and starts empty', () => {
      expect(component.label()).toBe('Restriction');
      expect(component.required()).toBeFalse();
      expect(component.invalid()).toBeFalse();
      expect(component.readonly()).toBeFalse();
      expect(component.functionCode()).toBe(MidasFunctions.STDF);
      expect(component.initialRestrictions()).toBeNull();
      expect(component.selectedRestrictions()).toEqual([]);
      expect(component.selectedOids()).toEqual([]);
      expect(q('.restrictions-list')).toBeNull();
      expect(q('.field-label').textContent?.trim()).toBe('Restriction');
    });

    it('renders label, required marker and invalid state', () => {
      setInputs({ label: 'Limits', required: true, invalid: true });
      expect(q('.field-label').textContent?.trim()).toBe('Limits');
      expect(q('.field-label').classList).toContain('required');
      expect(q('input').classList).toContain('form-icon-field-invalid');
      expect(q('input').getAttribute('aria-label')).toBe('Limits');
      expect(q('button').getAttribute('aria-label')).toBe('Search Limits');
    });
  });

  describe('initialRestrictions effect', () => {
    it('maps API restrictions into selections and renders cards', () => {
      setInputs({ initialRestrictions: [restriction(1, 'Adults'), restriction(2, 'ICU')] });
      expect(component.selectedRestrictions()).toEqual([
        { oid: 1, name: 'Adults' },
        { oid: 2, name: 'ICU' },
      ]);
      expect(component.selectedOids()).toEqual([1, 2]);
      expect(q('.count-text').textContent?.trim()).toBe('2 selected');
      expect(qAll('.restriction-name').map((e) => e.textContent?.trim())).toEqual(['Adults', 'ICU']);
      expect(qAll('.remove-icon').length).toBe(2);
    });

    it('coerces string OIDs and drops rows without a positive OID or wrapper', () => {
      setInputs({
        initialRestrictions: [
          { IndicatorRestrictions: { OID: '7' as unknown as number } },
          restriction(0, 'Zero'),
          {} as SmarTrackRulesIndicatorRestrictions,
        ],
      });
      expect(component.selectedRestrictions()).toEqual([{ oid: 7, name: '' }]);
    });

    it('tracks later changes and resets to empty when set back to null', () => {
      setInputs({ initialRestrictions: [restriction(1, 'Adults')] });
      setInputs({ initialRestrictions: [restriction(3, 'Peds')] });
      expect(component.selectedOids()).toEqual([3]);
      setInputs({ initialRestrictions: null });
      expect(component.selectedRestrictions()).toEqual([]);
    });
  });

  describe('openRestrictionSelector', () => {
    it('does nothing when readonly', () => {
      setInputs({ readonly: true });
      component.openRestrictionSelector();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('opens the dictionary lookup with the current selection as the ignore list', () => {
      mockModal({});
      setInputs({
        label: 'Limits',
        functionCode: MidasFunctions.STDF,
        initialRestrictions: [restriction(5, 'ICU')],
      });

      component.openRestrictionSelector();

      expect(modalService.show).toHaveBeenCalledTimes(1);
      const [comp, options] = modalService.show.calls.mostRecent().args;
      expect(comp).toBe(DictlookupSelectValueComponent);
      expect(options?.class).toBe('dictionary-lookup-modal');
      expect(options?.animated).toBeFalse();
      expect(options?.initialState).toEqual(
        jasmine.objectContaining({
          dictionary: Dictionary.IndicatorRestriction605,
          title: 'Select Restrictions',
          fieldLabelText: 'Limits',
          selectionMode: 'multiple',
          functionCode: MidasFunctions.STDF,
          searchSelectors: ['Description', 'Code'],
          ignoreList: [{ OID: 5, Name: 'ICU', Code: '' }],
        }) as never,
      );
      expect((component as unknown as { modalRef?: BsModalRef }).modalRef).toBeDefined();
    });

    it('replaces the selection and emits API shape when rows are picked', () => {
      mockModal({ isClosedByXButton: false, selectedData: [{ OID: '9', Name: 'Peds' }, { OID: '10' }] });
      setInputs({ initialRestrictions: [restriction(1, 'Adults')] });

      component.openRestrictionSelector();
      onHide.next(undefined);
      fixture.detectChanges();

      expect(component.selectedRestrictions()).toEqual([
        { oid: 9, name: 'Peds' },
        { oid: 10, name: '' },
      ]);
      expect(emitted).toEqual([
        [
          { IndicatorRestrictions: { OID: 9, Name: 'Peds' } },
          { IndicatorRestrictions: { OID: 10, Name: '' } },
        ],
      ]);
      expect(q('.count-text').textContent?.trim()).toBe('2 selected');
      expect((component as unknown as { modalRef?: BsModalRef }).modalRef).toBeUndefined();
    });

    it('only handles the first hide event', () => {
      mockModal({ isClosedByXButton: false, selectedData: [{ OID: '9', Name: 'Peds' }] });
      component.openRestrictionSelector();
      onHide.next(undefined);
      onHide.next(undefined);
      expect(emitted.length).toBe(1);
    });

    it('keeps the selection when closed with the X button', () => {
      mockModal({ isClosedByXButton: true, selectedData: [{ OID: '9', Name: 'Peds' }] });
      setInputs({ initialRestrictions: [restriction(1, 'Adults')] });
      component.openRestrictionSelector();
      onHide.next(undefined);
      expect(component.selectedOids()).toEqual([1]);
      expect(emitted).toEqual([]);
      expect((component as unknown as { modalRef?: BsModalRef }).modalRef).toBeUndefined();
    });

    it('keeps the selection when nothing was picked', () => {
      mockModal({ isClosedByXButton: false, selectedData: [] });
      setInputs({ initialRestrictions: [restriction(1, 'Adults')] });
      component.openRestrictionSelector();
      onHide.next(undefined);
      expect(component.selectedOids()).toEqual([1]);
      expect(emitted).toEqual([]);
    });

    it('keeps the selection when selectedData is missing', () => {
      mockModal({ isClosedByXButton: false });
      component.openRestrictionSelector();
      onHide.next(undefined);
      expect(component.selectedRestrictions()).toEqual([]);
      expect(emitted).toEqual([]);
    });

    it('ignores a hide without modal content', () => {
      mockModal(undefined);
      component.openRestrictionSelector();
      onHide.next(undefined);
      expect(emitted).toEqual([]);
      expect((component as unknown as { modalRef?: BsModalRef }).modalRef).toBeUndefined();
    });

    it('tolerates a ref without onHide', () => {
      const ref = mockModal({}, false);
      expect(() => component.openRestrictionSelector()).not.toThrow();
      expect((component as unknown as { modalRef?: BsModalRef }).modalRef).toBe(ref);
    });

    it('is triggered by clicking the input and the search button', () => {
      mockModal({});
      q('input').click();
      q('button').click();
      expect(modalService.show).toHaveBeenCalledTimes(2);
    });

    it('is not triggered by template clicks when readonly', () => {
      setInputs({ readonly: true });
      expect(q<HTMLInputElement>('input').disabled).toBeTrue();
      expect(q<HTMLButtonElement>('button').disabled).toBeTrue();
      q('input').dispatchEvent(new Event('click'));
      expect(modalService.show).not.toHaveBeenCalled();
    });
  });

  describe('onRemoveRestriction', () => {
    beforeEach(() => setInputs({ initialRestrictions: [restriction(1, 'Adults'), restriction(2, 'ICU')] }));

    it('removes the restriction and emits the remainder', () => {
      component.onRemoveRestriction(1);
      expect(component.selectedOids()).toEqual([2]);
      expect(emitted).toEqual([[{ IndicatorRestrictions: { OID: 2, Name: 'ICU' } }]]);
    });

    it('is triggered by the remove icon', () => {
      qAll('.remove-icon')[1].click();
      fixture.detectChanges();
      expect(component.selectedOids()).toEqual([1]);
      expect(qAll('.restriction-card').length).toBe(1);
    });

    it('hides the list after removing the last one', () => {
      component.onRemoveRestriction(1);
      component.onRemoveRestriction(2);
      fixture.detectChanges();
      expect(q('.restrictions-list')).toBeNull();
      expect(emitted[1]).toEqual([]);
    });

    it('does nothing when readonly and hides remove icons', () => {
      setInputs({ readonly: true });
      expect(qAll('.remove-icon').length).toBe(0);
      component.onRemoveRestriction(1);
      expect(component.selectedOids()).toEqual([1, 2]);
      expect(emitted).toEqual([]);
    });
  });
});
