import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject, throwError } from 'rxjs';
import { HCMService } from 'projects/cm-midas-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CoreService, OpenitemsService } from 'src/cm-services/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { ReviewCriteriaAssignmentComponent } from './review-criteria-assignment.component';

/* eslint-disable @typescript-eslint/no-explicit-any */
describe('ReviewCriteriaAssignmentComponent', () => {
  let component: ReviewCriteriaAssignmentComponent;
  let fixture: ComponentFixture<ReviewCriteriaAssignmentComponent>;

  let openItemsService: any;
  let modalService: any;
  let router: any;
  let sessionStorageService: any;
  let route: any;
  let hcmService: any;
  let toastService: any;
  let coreService: any;
  let dictionaryService: any;
  let helpService: any;
  let foundPill: boolean;
  let functionCode: string;

  const dictResponse = (items: any[]): any => ({ Results: { Dict: items } });

  const createComponent = (): void => {
    fixture = TestBed.createComponent(ReviewCriteriaAssignmentComponent);
    component = fixture.componentInstance;
  };

  const init = (): void => {
    createComponent();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    foundPill = false;
    functionCode = 'CSE';

    openItemsService = {
      pillCloseEvent: new Subject<any>(),
      accessArray: [],
      getItemList: jasmine.createSpy('getItemList').and.returnValue([{}]),
      registerItem: jasmine.createSpy('registerItem').and.returnValue(4),
      setItemRoute: jasmine.createSpy('setItemRoute'),
      removeItem: jasmine.createSpy('removeItem'),
      getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.callFake(() => (foundPill ? 4 : -1)),
      selectItem: jasmine.createSpy('selectItem'),
      setItemName: jasmine.createSpy('setItemName'),
      setItemDescription: jasmine.createSpy('setItemDescription'),
      setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
      getTraversalIndex: jasmine.createSpy('getTraversalIndex').and.returnValue(0),
      getItemProp: jasmine.createSpy('getItemProp').and.returnValue('/home'),
      getPreviousAvailablePill: jasmine.createSpy('getPreviousAvailablePill').and.returnValue(0),
    };
    modalService = {
      show: jasmine.createSpy('show'),
      getModalsCount: jasmine.createSpy('getModalsCount').and.returnValue(0),
      onHide: new Subject<any>(),
    };
    router = {
      navigate: jasmine.createSpy('navigate'),
      getCurrentNavigation: jasmine.createSpy('getCurrentNavigation').and.returnValue(null),
    };
    sessionStorageService = {
      getItemAsValue: jasmine.createSpy('getItemAsValue').and.returnValue(null),
      getItemAsString: jasmine.createSpy('getItemAsString').and.returnValue(null),
      setItem: jasmine.createSpy('setItem'),
      removeItem: jasmine.createSpy('removeItem'),
    };
    route = { snapshot: { paramMap: { get: jasmine.createSpy('get').and.callFake(() => functionCode) } } };
    hcmService = {
      getFacilityCriteria: jasmine.createSpy('getFacilityCriteria').and.returnValue(of({})),
      facilityCriteriaSet: jasmine.createSpy('facilityCriteriaSet').and.returnValue(of('OK')),
    };
    toastService = {
      ErrorToast: jasmine.createSpy('ErrorToast'),
      successToast: jasmine.createSpy('successToast'),
    };
    coreService = { getSiteParameter: jasmine.createSpy('getSiteParameter').and.returnValue(of('Y')) };
    dictionaryService = {
      getDictionary: jasmine.createSpy('getDictionary').and.returnValue(of(dictResponse([]))),
    };
    helpService = { loadHelpDocument: jasmine.createSpy('loadHelpDocument') };

    await TestBed.configureTestingModule({
      imports: [ReviewCriteriaAssignmentComponent, ReactiveFormsModule],
      providers: [
        FormBuilder,
        { provide: OpenitemsService, useValue: openItemsService },
        { provide: BsModalService, useValue: modalService },
        { provide: Router, useValue: router },
        { provide: FieldRulesService, useValue: { showRules$: of(false), setShowRules: jasmine.createSpy() } },
        { provide: SessionStorageService, useValue: sessionStorageService },
        { provide: ActivatedRoute, useValue: route },
        { provide: HCMService, useValue: hcmService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: CoreService, useValue: coreService },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: HelpService, useValue: helpService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(ReviewCriteriaAssignmentComponent, {
        set: { imports: [CommonModule, ReactiveFormsModule], schemas: [NO_ERRORS_SCHEMA], template: '' },
      })
      .compileComponents();
  });

  const rows = (): any[] => component.facilitiesFormArray.controls;

  describe('INITIAL STATE / ngOnInit', () => {
    it('should create with an empty facility list when the dictionary has none', () => {
      init();
      expect(component).toBeTruthy();
      expect(component.isInquiryMode).toBeFalse();
      expect(component.facilitiesFormArray.length).toBe(0);
      expect(hcmService.getFacilityCriteria).not.toHaveBeenCalled();
      expect(component.footerItemIndex).toBe(4);
      expect(component.showInterQualMRSColumn).toBeTrue();
      expect(component.showMCGColumn).toBeTrue();
    });

    it('should load every facility with its criteria, tolerating a failed criteria read', () => {
      dictionaryService.getDictionary.and.returnValue(
        of(dictResponse([
          { OID: 1, Name: 'Alpha', Code: 'A' },
          { OID: 2, Name: 'Beta', Code: 'B' },
        ]))
      );
      hcmService.getFacilityCriteria.and.callFake((oid: number) =>
        oid === 1
          ? of({ InterQual: 'Y', InterQualTabOrder: 2, Milliman: 'Y', MillimanTabOrder: 3, InterQualMRS: 'Y', InterQualTabOrderMRS: 4 })
          : throwError(() => new Error('x'))
      );
      init();
      expect(rows().length).toBe(2);
      expect(component.criteriaGroupFor(rows()[0]).value).toEqual({
        InterQualActive: true,
        InterQualTabOrder: 2,
        MillimanActive: true,
        MillimanTabOrder: 3,
        InterQualMRSActive: true,
        InterQualTabOrderMRS: 4,
      });
      expect(component.criteriaGroupFor(rows()[1]).value).toEqual({
        InterQualActive: false,
        InterQualTabOrder: null,
        MillimanActive: false,
        MillimanTabOrder: null,
        InterQualMRSActive: false,
        InterQualTabOrderMRS: null,
      });
    });

    it('should hide columns when site parameters are N', () => {
      coreService.getSiteParameter.and.returnValue(of('N'));
      init();
      expect(component.showInterQualMRSColumn).toBeFalse();
      expect(component.showMCGColumn).toBeFalse();
    });

    it('should open read-only for CS function code', () => {
      functionCode = 'CS';
      init();
      expect(component.isInquiryMode).toBeTrue();
      expect(component.theForm.disabled).toBeTrue();
      expect(openItemsService.setItemName).toHaveBeenCalledWith(4, 'Review Criteria Assignment - Read-Only');
    });

    it('should open read-only when navigation state requests it', () => {
      router.getCurrentNavigation.and.returnValue({ extras: { state: { navParams: { readOnly: true } } } });
      init();
      expect(component.isInquiryMode).toBeTrue();
    });

    it('should restore stored data for a found pill and skip reloading facilities', () => {
      foundPill = true;
      sessionStorageService.getItemAsValue.and.returnValue({
        Title: 'Stored',
        IsInquiryMode: false,
        FilterText: 'al',
        CurrentPage: 2,
        Facilities: [
          { Facility: { OID: 1, Name: 'Alpha' }, Criteria: { InterQualActive: true, MillimanActive: true }, Dirty: true },
          { Facility: { OID: 2, Name: 'Beta' } },
        ],
      });
      init();
      expect(component.title).toBe('Stored');
      expect(component.filterText).toBe('al');
      expect(component.currentPage).toBe(2);
      expect(rows().length).toBe(2);
      expect(component.criteriaGroupFor(rows()[0]).dirty).toBeTrue();
      expect(component.criteriaGroupFor(rows()[0]).value.MillimanActive).toBeTrue();
      expect(component.criteriaGroupFor(rows()[1]).dirty).toBeFalse();
      expect(dictionaryService.getDictionary).not.toHaveBeenCalled();
    });

    it('should restore defaults from sparse stored data and load facilities', () => {
      foundPill = true;
      sessionStorageService.getItemAsValue.and.returnValue({ Title: 'Stored', IsInquiryMode: true });
      init();
      expect(component.filterText).toBe('');
      expect(component.currentPage).toBe(1);
      expect(component.isInquiryMode).toBeTrue();
      expect(dictionaryService.getDictionary).toHaveBeenCalled();
    });

    it('should not restore when found pill has no stored data', () => {
      foundPill = true;
      init();
      expect(component.title).toBe('Review Criteria Assignment');
    });

    it('should cancel when its pill close event fires', () => {
      init();
      spyOn(component, 'cancelForm');
      openItemsService.pillCloseEvent.next({ id: 1 });
      openItemsService.pillCloseEvent.next(undefined);
      expect(component.cancelForm).not.toHaveBeenCalled();
      openItemsService.pillCloseEvent.next({ id: 4 });
      expect(component.cancelForm).toHaveBeenCalled();
    });
  });

  describe('with loaded facilities', () => {
    const names = Array.from({ length: 12 }, (_, i) => ({ OID: i + 1, Name: i === 0 ? 'Alpha' : `Fac ${i + 1}` }));

    beforeEach(() => {
      dictionaryService.getDictionary.and.returnValue(of(dictResponse(names)));
      init();
    });

    it('loadHelpDocument delegates to help service', () => {
      component.loadHelpDocument();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('');
    });

    describe('filtering and paging', () => {
      it('filteredFacilitiesControls returns all with no term and matches by name', () => {
        expect(component.filteredFacilitiesControls().length).toBe(12);
        component.filterText = '  ALP ';
        const filtered = component.filteredFacilitiesControls();
        expect(filtered.length).toBe(1);
        expect(filtered[0].index).toBe(0);
      });

      it('filteredFacilitiesControls tolerates rows without a facility name', () => {
        component.facilitiesFormArray.push(component['fb'].group({ Facility: [null] }));
        component.facilitiesFormArray.push(component['fb'].group({ Facility: [{ OID: 99 }] }));
        component.filterText = 'fac';
        expect(component.filteredFacilitiesControls().length).toBe(11);
      });

      it('onFilterChange sets text and resets page', () => {
        component.currentPage = 2;
        component.onFilterChange('abc');
        expect(component.filterText).toBe('abc');
        expect(component.currentPage).toBe(1);
        component.onFilterChange(null);
        expect(component.filterText).toBe('');
      });

      it('pagedFacilitiesControls and totalFilteredCount', () => {
        expect(component.totalFilteredCount).toBe(12);
        expect(component.pagedFacilitiesControls().length).toBe(10);
        component.currentPage = 2;
        expect(component.pagedFacilitiesControls().length).toBe(2);
      });

      it('onPageChange reads page, current or defaults to 1', () => {
        component.onPageChange({ detail: { page: 2 } } as any);
        expect(component.currentPage).toBe(2);
        component.onPageChange({ detail: { current: 3 } } as any);
        expect(component.currentPage).toBe(3);
        component.onPageChange({ detail: {} } as any);
        expect(component.currentPage).toBe(1);
        component.currentPage = 5;
        component.onPageChange(null);
        expect(component.currentPage).toBe(1);
      });

      it('clampPage keeps page within range', () => {
        component.currentPage = 9;
        component['clampPage']();
        expect(component.currentPage).toBe(2);
        component['clampPage']();
        expect(component.currentPage).toBe(2);
        component.filterText = 'zzz';
        component.currentPage = 3;
        component['clampPage']();
        expect(component.currentPage).toBe(1);
      });
    });

    describe('criteria groups', () => {
      it('criteriaGroupFor returns the existing group or builds a new one', () => {
        const existing = component.criteriaGroupFor(rows()[0]);
        expect(component.criteriaGroupFor(rows()[0])).toBe(existing);
        const orphan = component['fb'].group({ Facility: [null] });
        const built = component.criteriaGroupFor(orphan);
        expect(built).toBeTruthy();
        expect(component.criteriaGroupFor(orphan)).toBe(built);
      });

      it('buildCriteriaGroup disables the group in inquiry mode', () => {
        component.isInquiryMode = true;
        expect(component['buildCriteriaGroup']().disabled).toBeTrue();
      });

      it('onCriteriaChanged marks the row dirty and updates the pill', () => {
        component.onCriteriaChanged(rows()[0]);
        expect(component.criteriaGroupFor(rows()[0]).dirty).toBeTrue();
        expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(4, true);
        expect(component.hasUnsavedChanges).toBeTrue();
      });

      it('onCriteriaChanged ignores rows without a group', () => {
        component.onCriteriaChanged(component['fb'].group({ Facility: [null] }));
        expect(openItemsService.setItemIsDirty).not.toHaveBeenCalled();
      });

      it('onCriteriaChanged does nothing in inquiry mode', () => {
        component.isInquiryMode = true;
        component.onCriteriaChanged(rows()[0]);
        expect(component.criteriaGroupFor(rows()[0]).dirty).toBeFalse();
      });
    });

    describe('parseToggleValue', () => {
      const parse = (v: unknown): boolean => component['parseToggleValue'](v);

      it('handles null/undefined, booleans, strings and numbers', () => {
        expect(parse(null)).toBeFalse();
        expect(parse(undefined)).toBeFalse();
        expect(parse(true)).toBeTrue();
        expect(parse(false)).toBeFalse();
        expect(parse(' TRUE ')).toBeTrue();
        expect(parse('y')).toBeTrue();
        expect(parse('yes')).toBeTrue();
        expect(parse('1')).toBeTrue();
        expect(parse('no')).toBeFalse();
        expect(parse(0)).toBeFalse();
        expect(parse(2)).toBeTrue();
      });

      it('handles object shapes', () => {
        expect(parse({ value: 'true' })).toBeTrue();
        expect(parse({ detail: true })).toBeTrue();
        expect(parse({ target: { checked: true } })).toBeTrue();
        expect(parse({ target: {}, checked: 1 })).toBeTrue();
        expect(parse({ checked: 0 })).toBeFalse();
        expect(parse({})).toBeFalse();
      });

      it('returns false when inspecting the object throws', () => {
        const hostile = new Proxy(
          {},
          {
            has: () => {
              throw new Error('boom');
            },
          }
        );
        expect(parse(hostile)).toBeFalse();
      });

      it('returns false for other types', () => {
        expect(parse(() => true)).toBeFalse();
        expect(parse(Symbol('s'))).toBeFalse();
      });
    });

    describe('saveDisabled / hasUnsavedChanges', () => {
      it('is disabled in inquiry mode', () => {
        component.isInquiryMode = true;
        expect(component.saveDisabled).toBeTrue();
      });

      it('is disabled with no facilities', () => {
        component.facilitiesFormArray.clear();
        expect(component.saveDisabled).toBeTrue();
      });

      it('follows unsaved changes', () => {
        expect(component.saveDisabled).toBeTrue();
        component.criteriaGroupFor(rows()[1]).markAsDirty();
        expect(component.saveDisabled).toBeFalse();
      });
    });

    describe('save', () => {
      let messageRef: any;
      beforeEach(() => {
        messageRef = { content: { value: 'Yes' }, onHidden: new Subject<any>() };
        modalService.show.and.returnValue(messageRef);
      });

      it('does nothing when save is disabled', () => {
        component.save();
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('builds the confirmation message for dirty rows', () => {
        const g0 = component.criteriaGroupFor(rows()[0]);
        g0.patchValue({ InterQualMRSActive: true, InterQualTabOrderMRS: 2, MillimanActive: true, MillimanTabOrder: null });
        g0.markAsDirty();
        rows()[1].get('Facility').setValue(null);
        component.criteriaGroupFor(rows()[1]).markAsDirty();
        component.save(false);
        const options = modalService.show.calls.mostRecent().args[1];
        expect(modalService.show.calls.mostRecent().args[0]).toBe(MessageComponent);
        const message: string = options.initialState.message;
        expect(message).toContain('Alpha: InterQualMRS (Active, Tab Order 2), MCG (Active)');
        expect(message).toContain(': InterQualMRS (Inactive), MCG (Inactive)');
      });

      it('persists on Yes and stays open', () => {
        const g0 = component.criteriaGroupFor(rows()[0]);
        g0.patchValue({ MillimanActive: true, MillimanTabOrder: 0, InterQualMRSActive: true, InterQualTabOrderMRS: null, InterQualActive: 'yes' as any });
        g0.markAsDirty();
        const g1 = component.criteriaGroupFor(rows()[1]);
        g1.patchValue({ MillimanActive: true, MillimanTabOrder: 5, InterQualMRSActive: true, InterQualTabOrderMRS: 6 });
        g1.markAsDirty();
        component.save(false);
        messageRef.onHidden.next(null);
        expect(hcmService.facilityCriteriaSet).toHaveBeenCalledTimes(12);
        const first = hcmService.facilityCriteriaSet.calls.argsFor(0)[0];
        expect(first).toEqual({
          FacilityOID: 1,
          InterQual: 'Y',
          InterQualTabOrder: null,
          Milliman: 'Y',
          MillimanTabOrder: 1,
          InterQualMRS: 'Y',
          InterQualTabOrderMRS: 1,
        });
        const second = hcmService.facilityCriteriaSet.calls.argsFor(1)[0];
        expect(second.MillimanTabOrder).toBe(5);
        expect(second.InterQualTabOrderMRS).toBe(6);
        const third = hcmService.facilityCriteriaSet.calls.argsFor(2)[0];
        expect(third.Milliman).toBe('N');
        expect(third.InterQual).toBe('N');
        expect(third.InterQualMRS).toBe('N');
        expect(g0.dirty).toBeFalse();
        expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(4, false);
        expect(toastService.successToast).toHaveBeenCalled();
        expect(router.navigate).not.toHaveBeenCalled();
      });

      it('persists on Yes and closes when asked', () => {
        component.criteriaGroupFor(rows()[0]).markAsDirty();
        component.save(true);
        messageRef.onHidden.next(null);
        expect(router.navigate).toHaveBeenCalledWith(['/home']);
        expect(openItemsService.removeItem).toHaveBeenCalledWith(4);
      });

      it('does not persist on No', () => {
        component.criteriaGroupFor(rows()[0]).markAsDirty();
        messageRef.content.value = 'No';
        component.save();
        messageRef.onHidden.next(null);
        expect(hcmService.facilityCriteriaSet).not.toHaveBeenCalled();
      });

      it('shows an error toast with the failure message', () => {
        hcmService.facilityCriteriaSet.and.returnValue(throwError(() => ({ message: 'bad' })));
        component.criteriaGroupFor(rows()[0]).markAsDirty();
        component.save(true);
        messageRef.onHidden.next(null);
        expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to save', 'bad');
        expect(toastService.successToast).not.toHaveBeenCalled();
        expect(router.navigate).not.toHaveBeenCalled();
      });

      it('shows a default error message when the failure has none', () => {
        hcmService.facilityCriteriaSet.and.returnValue(throwError(() => undefined));
        component.criteriaGroupFor(rows()[0]).markAsDirty();
        component.save();
        messageRef.onHidden.next(null);
        expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to save', 'An error occurred');
      });
    });

    describe('persistAll edge cases', () => {
      it('returns when there are no facilities', () => {
        component.facilitiesFormArray.clear();
        component['persistAll'](false);
        expect(hcmService.facilityCriteriaSet).not.toHaveBeenCalled();
      });

      it('builds a default criteria group for rows without one', () => {
        component.facilitiesFormArray.clear();
        component.facilitiesFormArray.push(component['fb'].group({ Facility: [{ OID: 7, Name: 'X' }] }));
        component['persistAll'](false);
        expect(hcmService.facilityCriteriaSet).toHaveBeenCalledWith(jasmine.objectContaining({ FacilityOID: 7, InterQual: 'N' }));
        expect(toastService.successToast).toHaveBeenCalled();
      });
    });

    it('cancel clears rows and the dirty flag', () => {
      component.cancel();
      expect(component.facilitiesFormArray.length).toBe(0);
      expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(4, false);
    });

    describe('cancelForm', () => {
      let warningRef: any;
      beforeEach(() => {
        warningRef = { hide: jasmine.createSpy('hide'), content: { formsaved: true, value: 'Save' } };
        modalService.show.and.returnValue(warningRef);
      });

      it('leaves immediately when nothing changed', () => {
        component.cancelForm();
        expect(modalService.show).not.toHaveBeenCalled();
        expect(router.navigate).toHaveBeenCalledWith(['/home']);
        expect(component['pageCleanup']).toBeTrue();
      });

      it('saves and closes on Save', () => {
        component.criteriaGroupFor(rows()[0]).markAsDirty();
        spyOn(component, 'save');
        component.cancelForm();
        expect(modalService.show).toHaveBeenCalledWith(MessageComponent, jasmine.objectContaining({ ignoreBackdropClick: true }));
        modalService.onHide.next(null);
        expect(warningRef.hide).toHaveBeenCalled();
        expect(component.save).toHaveBeenCalledWith(true);
        modalService.onHide.next(null);
        expect(component.save).toHaveBeenCalledTimes(1);
      });

      it('leaves on Discard', () => {
        component.criteriaGroupFor(rows()[0]).markAsDirty();
        warningRef.content.value = 'Discard';
        component.cancelForm();
        modalService.onHide.next(null);
        expect(router.navigate).toHaveBeenCalled();
      });

      it('stays when the modal was dismissed without a choice', () => {
        component.criteriaGroupFor(rows()[0]).markAsDirty();
        warningRef.content.formsaved = false;
        component.cancelForm();
        modalService.onHide.next(null);
        expect(router.navigate).not.toHaveBeenCalled();
      });

      it('stays when the modal has no content', () => {
        component.criteriaGroupFor(rows()[0]).markAsDirty();
        warningRef.content = undefined;
        component.cancelForm();
        modalService.onHide.next(null);
        expect(router.navigate).not.toHaveBeenCalled();
      });
    });

    describe('session storage', () => {
      it('getDataToStore captures rows, criteria and dirty flags', () => {
        component.criteriaGroupFor(rows()[0]).markAsDirty();
        component.facilitiesFormArray.push(component['fb'].group({ Facility: [{ OID: 50, Name: 'NoGroup' }] }));
        component.filterText = 'f';
        const data = component['getDataToStore']();
        expect(data.Title).toBe('Review Criteria Assignment');
        expect(data.Facilities.length).toBe(13);
        expect(data.Facilities[0].Dirty).toBeTrue();
        expect(data.Facilities[1].Dirty).toBeFalse();
        expect(data.Facilities[12].Criteria).toBeUndefined();
        expect(data.Facilities[12].Dirty).toBeFalse();
        expect(data.FilterText).toBe('f');
        expect(data.CurrentPage).toBe(1);
        expect(data.IsInquiryMode).toBeFalse();
      });

      it('ngOnDestroy saves state unless the page was cleaned up', () => {
        component.ngOnDestroy();
        expect(sessionStorageService.setItem).toHaveBeenCalledWith('OpenItems|4', jasmine.any(Object));
        sessionStorageService.setItem.calls.reset();
        component['pageCleanup'] = true;
        component.ngOnDestroy();
        expect(sessionStorageService.setItem).not.toHaveBeenCalled();
      });
    });
  });
});
