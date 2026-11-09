import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ReporTrackDocumentLabel } from 'projects/cm-midas-api/model/reporTrackDocumentLabel';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { DocumentLabelProduct, ReportingService } from 'src/cm-services/reporting/reporting.service';
import { CUSTOM_LABEL_PRODUCT, LabelInformationModalComponent } from '../label-information-modal/label-information-modal.component';
import { LabelOptionsModalComponent } from './label-options-modal.component';
import { LabelOptionsModalTestIds } from './label-options-modal.testids';

describe('LabelOptionsModalComponent (legacy LabelOptions.vb)', () => {
  let fixture: ComponentFixture<LabelOptionsModalComponent>;
  let component: LabelOptionsModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let reporting: jasmine.SpyObj<ReportingService>;

  const AVERY = 'Avery Standard (Laser and Inkjet)';

  const products = (): DocumentLabelProduct[] => [
    {
      Name: AVERY,
      Labels: [
        { Name: '5160', Type: 'Address', ProductName: AVERY, Width: 2.63, Height: 1, PageSize: 'Letter' },
        { Name: '5161', Type: 'Shipping', ProductName: AVERY, Width: 4, Height: 2.5, PageSize: 'Letter' },
      ],
    },
    { Name: 'Other', Labels: [{ Name: 'X1', Type: 'Name Badge', ProductName: 'Other', Width: 3, Height: 2, PageSize: 'A4' }] },
    { Name: CUSTOM_LABEL_PRODUCT, Labels: [{ Name: 'C1', Type: 'Custom', ProductName: CUSTOM_LABEL_PRODUCT, IsCustom: true }] },
  ];

  const evt = (detail: unknown): Event => new CustomEvent('change', { detail });
  const byId = (id: string): HTMLElement | null => (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`);

  const create = (
    overrides: Partial<LabelOptionsModalComponent> = {},
    catalogue$: Observable<DocumentLabelProduct[]> = of(products())
  ): LabelOptionsModalComponent => {
    reporting.getDocumentLabels.and.returnValue(catalogue$);
    fixture = TestBed.createComponent(LabelOptionsModalComponent);
    const comp = fixture.componentInstance;
    Object.assign(comp, overrides);
    fixture.detectChanges();
    return comp;
  };

  const capture = (comp: LabelOptionsModalComponent): ReporTrackDocumentLabel[] => {
    const out: ReporTrackDocumentLabel[] = [];
    comp.applied.subscribe((l) => out.push(l));
    return out;
  };

  const lastInfoState = (): { label: ReporTrackDocumentLabel; isNew: boolean; existingNames: string[]; readOnly: boolean } =>
    (modalService.show.calls.mostRecent().args[1] as { initialState: never }).initialState;

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    modalService = jasmine.createSpyObj('BsModalService', ['show']);
    reporting = jasmine.createSpyObj('ReportingService', ['getDocumentLabels', 'saveDocumentCustomLabel', 'deleteDocumentCustomLabel']);

    await TestBed.configureTestingModule({
      imports: [LabelOptionsModalComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: BsModalService, useValue: modalService },
        { provide: ReportingService, useValue: reporting },
      ],
    }).compileComponents();
    component = create();
  });

  describe('init', () => {
    it('selects the default label (5160 under Avery) when none was chosen', () => {
      expect(component.loading()).toBeFalse();
      expect(component.productName()).toBe(AVERY);
      expect(component.selected()?.Name).toBe('5160');
    });

    it('selects the chosen label in its product', () => {
      const comp = create({ chosenLabel: { Name: 'X1', ProductName: 'Other' } });
      expect(comp.productName()).toBe('Other');
      expect(comp.selected()?.Name).toBe('X1');
    });

    it('falls back to the first product when the chosen product is unknown', () => {
      const comp = create({ chosenLabel: { Name: 'nope', ProductName: 'Missing' } });
      expect(comp.productName()).toBe(AVERY);
      expect(comp.selected()?.Name).toBe('5160');
    });

    it('falls back to the product first label when the chosen label is unknown', () => {
      const comp = create({ chosenLabel: { Name: 'nope', ProductName: 'Other' } });
      expect(comp.selected()?.Name).toBe('X1');
    });

    it('stays loading until the catalogue arrives', () => {
      const pending = new Subject<DocumentLabelProduct[]>();
      const comp = create({}, pending);
      expect(comp.loading()).toBeTrue();
      expect(byId(LabelOptionsModalTestIds.loading)).not.toBeNull();
      pending.next(products());
      fixture.detectChanges();
      expect(comp.loading()).toBeFalse();
      expect(byId(LabelOptionsModalTestIds.loading)).toBeNull();
    });

    it('reports an empty catalogue', () => {
      const comp = create({}, of([]));
      expect(comp.errorMessage()).toBe('No document labels are defined.');
      expect(comp.products()).toEqual([]);
    });

    it('treats a null catalogue like an empty one', () => {
      expect(create({}, of(null as never)).errorMessage()).toBe('No document labels are defined.');
    });

    it('reports a load failure', () => {
      const comp = create({}, throwError(() => new Error('x')));
      expect(comp.loading()).toBeFalse();
      expect(comp.errorMessage()).toBe('Unable to load the label catalogue.');
    });
  });

  describe('computed lists', () => {
    it('productOptions and labelOptions follow the current product', () => {
      expect(component.productOptions().map((o) => o.key)).toEqual([AVERY, 'Other', CUSTOM_LABEL_PRODUCT]);
      expect(component.labelOptions()).toEqual([
        { key: '5160', text: '5160-Address' },
        { key: '5161', text: '5161-Shipping' },
      ]);
    });

    it('labelOptions is empty when there is no current product', () => {
      component.productName.set('');
      expect(component.currentProduct()).toBeNull();
      expect(component.labelOptions()).toEqual([]);
    });

    it('canDelete is true only for a custom label when editable', () => {
      expect(component.canDelete()).toBeFalse();
      component.onProduct(evt(CUSTOM_LABEL_PRODUCT));
      expect(component.canDelete()).toBeTrue();
      expect(create({ readOnly: true, chosenLabel: { Name: 'C1', ProductName: CUSTOM_LABEL_PRODUCT } }).canDelete()).toBeFalse();
    });
  });

  describe('onProduct', () => {
    it('selects the first label of the new product', () => {
      component.onProduct(evt('Other'));
      expect(component.productName()).toBe('Other');
      expect(component.selected()?.Name).toBe('X1');
    });

    it('ignores the same product and an empty value', () => {
      component.onLabel(evt('5161'));
      component.onProduct(evt(AVERY));
      component.onProduct(evt(null));
      expect(component.productName()).toBe(AVERY);
      expect(component.selected()?.Name).toBe('5161');
    });
  });

  describe('onLabel', () => {
    it('selects by string key', () => {
      component.onLabel(evt('5161'));
      expect(component.selected()?.Name).toBe('5161');
    });

    it('accepts a numeric key', () => {
      component.products.set([{ Name: AVERY, Labels: [{ Name: '5160' }, { Name: '8160' }] }]);
      component.onLabel(evt(8160));
      expect(component.selected()?.Name).toBe('8160');
    });

    it('ignores non string/number details and unknown names', () => {
      component.onLabel(evt({}));
      component.onLabel(evt('nope'));
      expect(component.selected()?.Name).toBe('5160');
    });
  });

  describe('onLabelDoubleClick', () => {
    it('selects the label and accepts it', () => {
      const applied = capture(component);
      component.onLabelDoubleClick(evt('5161'));
      expect(applied.map((l) => l.Name)).toEqual(['5161']);
      expect(modalRef.hide).toHaveBeenCalled();
    });
  });

  describe('inches', () => {
    it('formats as 0.0# in', () => {
      expect(component.inches(2.63)).toBe('2.63 in');
      expect(component.inches(1)).toBe('1.0 in');
      expect(component.inches(2.5)).toBe('2.5 in');
      expect(component.inches(undefined)).toBe('0.0 in');
    });
  });

  describe('openInformation', () => {
    const open = (content: unknown = { saved: new Subject<ReporTrackDocumentLabel>() }): void => {
      modalService.show.and.returnValue({ content } as never);
    };

    it('opens Label Information with a copy of the selected label and every existing name', () => {
      open();
      component.openInformation(false);
      expect(modalService.show.calls.mostRecent().args[0]).toBe(LabelInformationModalComponent);
      const state = lastInfoState();
      expect(state.label).toEqual(component.selected()!);
      expect(state.label).not.toBe(component.selected()!);
      expect(state.isNew).toBeFalse();
      expect(state.existingNames).toEqual(['5160', '5161', 'X1', 'C1']);
      expect(state.readOnly).toBeFalse();
    });

    it('passes isNew and read-only through', () => {
      open();
      const comp = create({ readOnly: true });
      comp.openInformation(true);
      expect(lastInfoState().isNew).toBeTrue();
      expect(lastInfoState().readOnly).toBeTrue();
    });

    it('does nothing with no selection or while busy', () => {
      open();
      component.busy.set(true);
      component.openInformation(false);
      component.busy.set(false);
      component.selected.set(null);
      component.openInformation(false);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('tolerates a modal without content', () => {
      open(null);
      expect(() => component.openInformation(false)).not.toThrow();
    });

    it('saves the emitted custom label and selects it in the Custom Labels product', () => {
      const saved$ = new Subject<ReporTrackDocumentLabel>();
      open({ saved: saved$ });
      reporting.saveDocumentCustomLabel.and.returnValue(
        of({ Name: 'ignored', Labels: [{ Name: 'C1', IsCustom: true }, { Name: 'C2', IsCustom: true }] })
      );
      component.openInformation(true);
      saved$.next({ Name: 'C2', IsCustom: true });
      expect(reporting.saveDocumentCustomLabel).toHaveBeenCalledWith({ Name: 'C2', IsCustom: true });
      expect(component.busy()).toBeFalse();
      expect(component.productName()).toBe(CUSTOM_LABEL_PRODUCT);
      expect(component.selected()?.Name).toBe('C2');
      expect(component.products().filter((p) => p.Name === CUSTOM_LABEL_PRODUCT).length).toBe(1);
    });

    it('adds the Custom Labels product when none existed', () => {
      const saved$ = new Subject<ReporTrackDocumentLabel>();
      open({ saved: saved$ });
      component.products.set(products().slice(0, 2));
      reporting.saveDocumentCustomLabel.and.returnValue(of({ Name: 'x', Labels: [{ Name: 'C9', IsCustom: true }] }));
      component.openInformation(true);
      saved$.next({ Name: 'C9' });
      expect(component.products().length).toBe(3);
      expect(component.productName()).toBe(CUSTOM_LABEL_PRODUCT);
      expect(component.selected()?.Name).toBe('C9');
    });

    it('shows a message when saving fails', () => {
      const saved$ = new Subject<ReporTrackDocumentLabel>();
      open({ saved: saved$ });
      reporting.saveDocumentCustomLabel.and.returnValue(throwError(() => new Error('x')));
      component.openInformation(true);
      saved$.next({ Name: 'C2' });
      expect(component.busy()).toBeFalse();
      expect(component.errorMessage()).toBe('C2 could not be saved.');
    });
  });

  describe('deleteLabel', () => {
    let onHidden: Subject<void>;
    let messageContent: { value: string };

    beforeEach(() => {
      onHidden = new Subject<void>();
      messageContent = { value: '' };
      modalService.show.and.returnValue({ content: messageContent, onHidden } as never);
      component.onProduct(evt(CUSTOM_LABEL_PRODUCT));
    });

    it('does nothing for a non-custom label, read-only or busy', () => {
      component.onProduct(evt(AVERY));
      component.deleteLabel();
      expect(modalService.show).not.toHaveBeenCalled();
      component.onProduct(evt(CUSTOM_LABEL_PRODUCT));
      component.busy.set(true);
      component.deleteLabel();
      expect(modalService.show).not.toHaveBeenCalled();
      const comp = create({ readOnly: true, chosenLabel: { Name: 'C1', ProductName: CUSTOM_LABEL_PRODUCT } });
      comp.deleteLabel();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('asks for confirmation naming the label', () => {
      component.deleteLabel();
      expect(modalService.show.calls.mostRecent().args[0]).toBe(MessageComponent);
      const state = (modalService.show.calls.mostRecent().args[1] as { initialState: { message: string; responseButtons: { value: string }[] } }).initialState;
      expect(state.message).toBe('C1 will be permanently deleted.\n\nContinue?');
      expect(state.responseButtons.map((b) => b.value)).toEqual(['No', 'Yes']);
    });

    it('does not delete unless the answer is Yes', () => {
      component.deleteLabel();
      messageContent.value = 'No';
      onHidden.next();
      expect(reporting.deleteDocumentCustomLabel).not.toHaveBeenCalled();
    });

    it('deletes on Yes and reselects the first remaining custom label', () => {
      reporting.deleteDocumentCustomLabel.and.returnValue(of({ Name: CUSTOM_LABEL_PRODUCT, Labels: [{ Name: 'C2', IsCustom: true }] }));
      component.deleteLabel();
      messageContent.value = 'Yes';
      onHidden.next();
      expect(reporting.deleteDocumentCustomLabel).toHaveBeenCalledWith(jasmine.objectContaining({ Name: 'C1' }));
      expect(component.busy()).toBeFalse();
      expect(component.productName()).toBe(CUSTOM_LABEL_PRODUCT);
      expect(component.selected()?.Name).toBe('C2');
    });

    it('keeps the current product when the remaining labels are saved while another product is shown', () => {
      reporting.deleteDocumentCustomLabel.and.returnValue(of({ Name: CUSTOM_LABEL_PRODUCT, Labels: [{ Name: 'C2', IsCustom: true }] }));
      component.deleteLabel();
      component.productName.set('Other');
      messageContent.value = 'Yes';
      onHidden.next();
      expect(component.productName()).toBe('Other');
    });

    it('drops the Custom Labels product when the last custom label is deleted and falls back to Avery', () => {
      reporting.deleteDocumentCustomLabel.and.returnValue(of({ Name: CUSTOM_LABEL_PRODUCT, Labels: [] }));
      component.deleteLabel();
      messageContent.value = 'Yes';
      onHidden.next();
      expect(component.products().map((p) => p.Name)).toEqual([AVERY, 'Other']);
      expect(component.productName()).toBe(AVERY);
      expect(component.selected()?.Name).toBe('5160');
    });

    it('falls back to the first product when Avery is not in the catalogue', () => {
      component.products.set([
        { Name: 'Other', Labels: [{ Name: 'X1' }] },
        { Name: CUSTOM_LABEL_PRODUCT, Labels: [{ Name: 'C1', IsCustom: true }] },
      ]);
      component.onProduct(evt(CUSTOM_LABEL_PRODUCT));
      reporting.deleteDocumentCustomLabel.and.returnValue(of(null as never));
      component.deleteLabel();
      messageContent.value = 'Yes';
      onHidden.next();
      expect(component.productName()).toBe('Other');
    });

    it('clears the selection when nothing is left', () => {
      component.products.set([{ Name: CUSTOM_LABEL_PRODUCT, Labels: [{ Name: 'C1', IsCustom: true }] }]);
      component.onProduct(evt('x'));
      component.productName.set(CUSTOM_LABEL_PRODUCT);
      component.selected.set({ Name: 'C1', IsCustom: true });
      reporting.deleteDocumentCustomLabel.and.returnValue(of({ Name: CUSTOM_LABEL_PRODUCT, Labels: [] }));
      component.deleteLabel();
      messageContent.value = 'Yes';
      onHidden.next();
      expect(component.productName()).toBe('');
      expect(component.selected()).toBeNull();
    });

    it('shows a message when deleting fails', () => {
      reporting.deleteDocumentCustomLabel.and.returnValue(throwError(() => new Error('x')));
      component.deleteLabel();
      messageContent.value = 'Yes';
      onHidden.next();
      expect(component.busy()).toBeFalse();
      expect(component.errorMessage()).toBe('C1 could not be deleted.');
    });
  });

  describe('ok', () => {
    it('emits a copy of the selected label and hides', () => {
      const applied = capture(component);
      component.ok();
      expect(applied.length).toBe(1);
      expect(applied[0]).toEqual(component.selected()!);
      expect(applied[0]).not.toBe(component.selected()!);
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('does nothing when read-only or with no selection', () => {
      const comp = create({ readOnly: true });
      const applied = capture(comp);
      comp.ok();
      component.selected.set(null);
      component.ok();
      expect(applied).toEqual([]);
      expect(modalRef.hide).not.toHaveBeenCalled();
    });
  });

  it('close hides the modal without emitting', () => {
    const applied = capture(component);
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
    expect(applied).toEqual([]);
  });

  it('completes the applied emitter on destroy', () => {
    const spy = jasmine.createSpy('complete');
    component.applied.subscribe({ complete: spy });
    fixture.destroy();
    expect(spy).toHaveBeenCalled();
  });

  describe('template', () => {
    it('shows the selected label information', () => {
      expect(byId(LabelOptionsModalTestIds.selectedName)?.textContent).toContain('5160');
      expect(byId(LabelOptionsModalTestIds.type)?.textContent).toContain('Address');
      expect(byId(LabelOptionsModalTestIds.width)?.textContent).toContain('2.63 in');
      expect(byId(LabelOptionsModalTestIds.height)?.textContent).toContain('1.0 in');
      expect(byId(LabelOptionsModalTestIds.pageSize)?.textContent).toContain('Letter');
    });

    it('shows the error message and no body for an empty catalogue', () => {
      create({}, of([]));
      expect(byId(LabelOptionsModalTestIds.error)?.textContent).toContain('No document labels are defined.');
      expect(byId(LabelOptionsModalTestIds.product)).toBeNull();
      expect(byId(LabelOptionsModalTestIds.ok)).toBeNull();
      expect(byId(LabelOptionsModalTestIds.cancel)).not.toBeNull();
    });

    it('hides New Label, Delete and OK when read-only but keeps Details', () => {
      create({ readOnly: true });
      expect(byId(LabelOptionsModalTestIds.newLabel)).toBeNull();
      expect(byId(LabelOptionsModalTestIds.delete)).toBeNull();
      expect(byId(LabelOptionsModalTestIds.ok)).toBeNull();
      expect(byId(LabelOptionsModalTestIds.details)).not.toBeNull();
    });

    it('disables Delete for a non-custom label and enables it for a custom one', () => {
      expect(byId(LabelOptionsModalTestIds.delete)?.hasAttribute('disabled')).toBeTrue();
      component.onProduct(evt(CUSTOM_LABEL_PRODUCT));
      fixture.detectChanges();
      expect(byId(LabelOptionsModalTestIds.delete)?.hasAttribute('disabled')).toBeFalse();
    });

    it('product and label events route to the handlers', () => {
      byId(LabelOptionsModalTestIds.product)?.dispatchEvent(new CustomEvent('symplvalue', { detail: 'Other' }));
      expect(component.productName()).toBe('Other');
      byId(LabelOptionsModalTestIds.labels)?.dispatchEvent(evt('X1'));
      expect(component.selected()?.Name).toBe('X1');
    });

    it('Details, New Label, OK, Close and the close icon fire their handlers', () => {
      modalService.show.and.returnValue({ content: {} } as never);
      byId(LabelOptionsModalTestIds.details)?.click();
      byId(LabelOptionsModalTestIds.newLabel)?.click();
      expect(modalService.show).toHaveBeenCalledTimes(2);
      byId(LabelOptionsModalTestIds.ok)?.click();
      byId(LabelOptionsModalTestIds.cancel)?.click();
      byId(LabelOptionsModalTestIds.close)?.click();
      expect(modalRef.hide).toHaveBeenCalledTimes(3);
    });
  });
});
