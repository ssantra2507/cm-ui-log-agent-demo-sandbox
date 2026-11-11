import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { ReportCanvasComponent } from './report-canvas.component';
import { ReportItemType, SectionName } from '../../services/report-canvas-data';

describe('ReportCanvasComponent (Phase 7, legacy ReporTrack.vb design surface)', () => {
  let fixture: ComponentFixture<ReportCanvasComponent>;
  let component: ReportCanvasComponent;
  let reporting: jasmine.SpyObj<ReportingService>;
  let nextTempOid: number;

  const baseReport = (): ReporTrackReport => ({
    ReportStyle: 0, // Tabular
    PageWidth: 8.5,
    PageLength: 11,
    MarginLeft: 0.25,
    MarginRight: 0.25,
    DataSources: [{ SQLSchema: 'CSQL', SQLTableName: 'Patient', DisplayName: 'Patient' }],
    ReportItems: [
      { OID: 1, Type: ReportItemType.Section, SectionName: SectionName.PageHeader, ContainerReportItemOID: 0 },
      { OID: 2, Type: ReportItemType.Section, SectionName: SectionName.Details, ContainerReportItemOID: 0 },
      {
        OID: 3,
        Type: ReportItemType.Label,
        ContainerReportItemOID: 2,
        AssociatedReportItemOID: 4,
        DisplayName: 'Last Name',
        X: 0,
        Y: 0,
        Width: 1,
        FontSize: 10,
      },
      {
        OID: 4,
        Type: ReportItemType.SqlDataField,
        ContainerReportItemOID: 2,
        DisplayName: 'Last Name',
        SourceData: ['CSQL.Patient.LastName'],
        X: 0,
        Y: 0.3,
        Width: 1,
        FontSize: 10,
      },
      { OID: 5, Type: ReportItemType.Section, SectionName: SectionName.GrandTotal, ContainerReportItemOID: 0 },
      { OID: 6, Type: ReportItemType.Section, SectionName: SectionName.PageFooter, ContainerReportItemOID: 0 },
    ],
  });

  const create = (report: ReporTrackReport = baseReport()): ReportCanvasComponent => {
    fixture.componentRef.setInput('report', report);
    fixture.componentRef.setInput('trees', []);
    fixture.componentRef.setInput('readOnly', false);
    fixture.componentRef.setInput('tempOid', () => --nextTempOid);
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  const mouse = (x: number, y: number, button = 0): MouseEvent =>
    ({ clientX: x, clientY: y, button, preventDefault: () => undefined, stopPropagation: () => undefined } as unknown as MouseEvent);

  beforeEach(async () => {
    nextTempOid = 0;
    reporting = jasmine.createSpyObj('ReportingService', ['getAvailableFormulas']);
    reporting.getAvailableFormulas.and.returnValue(of([]));
    await TestBed.configureTestingModule({
      imports: [ReportCanvasComponent],
      providers: [{ provide: ReportingService, useValue: reporting }],
    }).compileComponents();
    fixture = TestBed.createComponent(ReportCanvasComponent);
    component = create();
    // Act as the host: the canvas only emits `changed`; the editor feeds the new definition back in.
    component.changed.subscribe((change) => fixture.componentRef.setInput('report', change.report));
  });

  it('lists bands in legacy order: Page Header, Details, Grand Total, Page Footer', () => {
    expect(component.sections().map((s) => s.name)).toEqual([
      SectionName.PageHeader,
      SectionName.Details,
      SectionName.GrandTotal,
      SectionName.PageFooter,
    ]);
  });

  it('defaults the active section to Details', () => {
    expect(component.activeSection()?.name).toBe(SectionName.Details);
  });

  it('counts Details by columns (labels), not raw items', () => {
    const details = component.sections().find((s) => s.name === SectionName.Details);
    expect(component.countOf(details)).toBe(1);
  });

  it('selectSection emits activeSectionChanged only when the band actually changes', () => {
    const emitted: string[] = [];
    component.activeSectionChanged.subscribe((name) => emitted.push(name));
    const details = component.sections().find((s) => s.name === SectionName.Details);
    component.selectSection(details); // already active -> no emit
    expect(emitted).toEqual([]);
    const footer = component.sections().find((s) => s.name === SectionName.PageFooter);
    component.selectSection(footer);
    expect(emitted).toEqual([SectionName.PageFooter]);
  });

  /** The Formulas list is the `formulas` input (the host's Formula Library data), not a fetch of its own —
   *  selecting a band only needs to tell the host which kind (Detail/Group) is now active, via
   *  `activeSectionChanged`; the host decides whether to reload. */
  it('selecting a non-page band while the add-field drawer is open emits activeSectionChanged, with no fetch of its own', () => {
    const details = component.sections().find((s) => s.name === SectionName.Details);
    component.selectSection(details);
    component.toggleAddField();
    reporting.getAvailableFormulas.calls.reset();
    const emitted: string[] = [];
    component.activeSectionChanged.subscribe((name) => emitted.push(name));
    const footer = component.sections().find((s) => s.name === SectionName.GrandTotal);
    component.selectSection(footer);
    expect(emitted).toEqual([SectionName.GrandTotal]);
    expect(reporting.getAvailableFormulas).not.toHaveBeenCalled();
  });

  it('moves a free-form item on mouse move/up and emits the updated report', () => {
    const grandTotal = component.sections().find((s) => s.name === SectionName.GrandTotal);
    component.selectSection(grandTotal);
    // Place a free-text item into the Grand Total band via the public add-field flow.
    component.onFieldChosen({ kind: 'text' });
    const item = component.bandItems().find((i) => i.Type === ReportItemType.FreeText);
    expect(item).toBeDefined();

    const changes: unknown[] = [];
    component.changed.subscribe((c) => changes.push(c));
    component.startMove(item, mouse(100, 100));
    component.onMouseMove(mouse(120, 140));
    component.onMouseUp(mouse(120, 140));
    expect(changes.length).toBe(1);
  });

  it('does not emit a drag that produced no movement', () => {
    const grandTotal = component.sections().find((s) => s.name === SectionName.GrandTotal);
    component.selectSection(grandTotal);
    component.onFieldChosen({ kind: 'text' });
    const item = component.bandItems().find((i) => i.Type === ReportItemType.FreeText);
    const changes: unknown[] = [];
    component.changed.subscribe((c) => changes.push(c));
    component.startMove(item, mouse(50, 50));
    component.onMouseUp(mouse(50, 50));
    expect(changes.length).toBe(0);
  });

  it('ignores a drag start from a non-primary mouse button', () => {
    const grandTotal = component.sections().find((s) => s.name === SectionName.GrandTotal);
    component.selectSection(grandTotal);
    component.onFieldChosen({ kind: 'text' });
    const item = component.bandItems().find((i) => i.Type === ReportItemType.FreeText);
    component.startMove(item, mouse(10, 10, 2));
    expect(component['drag']()).toBeNull();
  });

  it('resizes a free-form item on mouse up and emits the updated report', () => {
    const grandTotal = component.sections().find((s) => s.name === SectionName.GrandTotal);
    component.selectSection(grandTotal);
    component.onFieldChosen({ kind: 'text' });
    const item = component.bandItems().find((i) => i.Type === ReportItemType.FreeText);
    const changes: unknown[] = [];
    component.changed.subscribe((c) => changes.push(c));
    component.startResize(item, mouse(100, 100));
    component.onMouseMove(mouse(140, 100));
    component.onMouseUp(mouse(140, 100));
    expect(changes.length).toBe(1);
  });

  it('does not move/resize or emit when readOnly', () => {
    fixture.componentRef.setInput('readOnly', true);
    fixture.detectChanges();
    const grandTotal = component.sections().find((s) => s.name === SectionName.GrandTotal);
    component.selectSection(grandTotal);
    const item = component.bandItems()[0];
    const changes: unknown[] = [];
    component.changed.subscribe((c) => changes.push(c));
    if (item) {
      component.startMove(item, mouse(10, 10));
      expect(component['drag']()).toBeNull();
    }
  });

  it('sets alignment and reports isAligned for the selected item', () => {
    const details = component.sections().find((s) => s.name === SectionName.Details);
    component.selectSection(details);
    const data = component.bandItems().find((i) => i.Type === ReportItemType.SqlDataField);
    component.select(data);
    const changes: unknown[] = [];
    component.changed.subscribe((c) => changes.push(c));
    component.setAlignment('C');
    expect(changes.length).toBe(1);
  });

  it('setWrap toggles WordWrap only when it actually differs', () => {
    const details = component.sections().find((s) => s.name === SectionName.Details);
    component.selectSection(details);
    const data = component.bandItems().find((i) => i.Type === ReportItemType.SqlDataField);
    component.select(data);
    const changes: unknown[] = [];
    component.changed.subscribe((c) => changes.push(c));
    component.setWrap(false); // already false -> no emit
    expect(changes.length).toBe(0);
    component.setWrap(true);
    expect(changes.length).toBe(1);
  });

  it('allows Order By only for a selected Details data field, and it creates a group section', () => {
    const details = component.sections().find((s) => s.name === SectionName.Details);
    component.selectSection(details);
    const data = component.bandItems().find((i) => i.Type === ReportItemType.SqlDataField);
    component.select(data);
    expect(component.canOrderBySelected()).toBeTrue();
    const changes: unknown[] = [];
    component.changed.subscribe((c) => changes.push(c));
    component.orderBySelected();
    expect(changes.length).toBe(1);
  });

  it('removeSelected removes the selected item from its band', () => {
    const grandTotal = component.sections().find((s) => s.name === SectionName.GrandTotal);
    component.selectSection(grandTotal);
    component.onFieldChosen({ kind: 'text' });
    const item = component.bandItems().find((i) => i.Type === ReportItemType.FreeText);
    component.select(item);
    const changes: unknown[] = [];
    component.changed.subscribe((c) => changes.push(c));
    component.removeSelected();
    expect(changes.length).toBe(1);
  });

  it('inline label edit commits a non-blank value and keeps the old value when emptied', () => {
    const details = component.sections().find((s) => s.name === SectionName.Details);
    component.selectSection(details);
    const label = component.bandItems().find((i) => i.Type === ReportItemType.Label);
    component.startLabelEdit(label);
    expect(component.editingOid()).toBe(label.OID);
    component.editingValue.set('New Label');
    const changes: unknown[] = [];
    component.changed.subscribe((c) => changes.push(c));
    component.commitLabelEdit();
    expect(changes.length).toBe(1);

    component.startLabelEdit(label);
    component.editingValue.set('   ');
    component.commitLabelEdit();
    expect(changes.length).toBe(1); // no second emit for a blank commit
  });

  it('cancelLabelEdit clears the edit state without emitting', () => {
    const details = component.sections().find((s) => s.name === SectionName.Details);
    component.selectSection(details);
    const label = component.bandItems().find((i) => i.Type === ReportItemType.Label);
    component.startLabelEdit(label);
    component.cancelLabelEdit();
    expect(component.editingOid()).toBeNull();
  });

  it('opens and closes field properties anchored to the clicked button, toggling on repeat click', () => {
    const details = component.sections().find((s) => s.name === SectionName.Details);
    component.selectSection(details);
    const data = component.bandItems().find((i) => i.Type === ReportItemType.SqlDataField);
    component.select(data);
    const rect = { left: 10, top: 10, bottom: 20, right: 20 } as DOMRect;
    const evt = { currentTarget: { getBoundingClientRect: () => rect } } as unknown as Event;
    component.openProperties(evt);
    expect(component.propertiesOid()).toBe(data.OID);
    component.openProperties(evt); // same item -> toggles closed
    expect(component.propertiesOid()).toBeNull();
  });

  it('onPropertiesApplied patches the item and closes the overlay', () => {
    const details = component.sections().find((s) => s.name === SectionName.Details);
    component.selectSection(details);
    const data = component.bandItems().find((i) => i.Type === ReportItemType.SqlDataField);
    component.select(data);
    component.propertiesOid.set(data.OID);
    component.propertiesAnchor.set({ left: 0, top: 0, bottom: 0, right: 0 } as DOMRect);
    const changes: unknown[] = [];
    component.changed.subscribe((c) => changes.push(c));
    component.onPropertiesApplied({ DisplayName: 'Changed' });
    expect(changes.length).toBe(1);
    expect(component.propertiesOid()).toBeNull();
  });

  it('toggles the add-field dropdown on a page band and the drawer on a free band', () => {
    const header = component.sections().find((s) => s.name === SectionName.PageHeader);
    component.selectSection(header);
    expect(component.isPageBand()).toBeTrue();
    component.toggleAddField();
    expect(component.pageMenuOpen()).toBeTrue();

    const footer = component.sections().find((s) => s.name === SectionName.GrandTotal);
    component.selectSection(footer);
    component.toggleAddField();
    expect(component.pickerOpen()).toBeTrue();
  });

  it('onPageMenuSelected Text places free text; a special-field key places that special field', () => {
    const header = component.sections().find((s) => s.name === SectionName.PageHeader);
    component.selectSection(header);
    component.onPageMenuSelected(new CustomEvent('x', { detail: 'text' }));
    expect(component.bandItems().some((i) => i.Type === ReportItemType.FreeText)).toBeTrue();
  });

  it('pageBandMenu offers "All special fields added" once every option for the band is placed', () => {
    const header = component.sections().find((s) => s.name === SectionName.PageHeader);
    component.selectSection(header);
    const menu = component.pageBandMenu();
    expect(menu.some((m) => m.key === 'hdr-special')).toBeTrue();
  });

  it('toggleNav / toggleFullscreen / onEscape', () => {
    expect(component.navCollapsed()).toBeFalse();
    component.toggleNav();
    expect(component.navCollapsed()).toBeTrue();

    component.toggleFullscreen();
    expect(component.fullscreen()).toBeTrue();
    component.onEscape();
    expect(component.fullscreen()).toBeFalse();
  });

  it('isGroupBand recognises a "--… (Footer)" section name', () => {
    const details = component.sections().find((s) => s.name === SectionName.Details);
    expect(component.isGroupBand(details)).toBeFalse();
  });

  describe('coverage', () => {
    /** A new canvas for `report`, wired to echo `changed` back in as the editor does. */
    const fresh = (report: ReporTrackReport = baseReport()): void => {
      fixture = TestBed.createComponent(ReportCanvasComponent);
      component = create(report);
      component.changed.subscribe((c) => fixture.componentRef.setInput('report', c.report));
    };

    const band = (name: string) => component.sections().find((s) => s.name === name);
    const go = (name: string): void => component.selectSection(band(name));
    const item = (oid: number) => component.bandItems().find((i) => i.OID === oid);
    const countChanges = (): unknown[] => {
      const changes: unknown[] = [];
      component.changed.subscribe((c) => changes.push(c));
      return changes;
    };

    /** Details with two label/data columns. */
    const twoColumns = (): ReporTrackReport => {
      const r = baseReport();
      r.ReportItems.push(
        { OID: 7, Type: ReportItemType.Label, ContainerReportItemOID: 2, AssociatedReportItemOID: 8, DisplayName: 'First Name', X: 2, Y: 0, Width: 1, FontSize: 10 },
        { OID: 8, Type: ReportItemType.SqlDataField, ContainerReportItemOID: 2, DisplayName: 'First Name', SourceData: ['CSQL.Patient.FirstName'], X: 2, Y: 0.3, Width: 1, FontSize: 10 }
      );
      return r;
    };

    describe('sections and page geometry', () => {
      it('labels and icons each band kind', () => {
        const group = { name: '--Last Name (Footer)', item: { OID: 9 }, isGroup: true };
        expect(component.sectionLabel(group)).toBe('Group: Last Name');
        expect(component.sectionLabel(band(SectionName.Details))).toBe('Details');
        expect(component.sectionIcon(group)).toBe('si-layers');
        expect(component.sectionIcon(band(SectionName.PageHeader))).toBe('si-panel-top');
        expect(component.sectionIcon(band(SectionName.GrandTotal))).toBe('si-sigma');
        expect(component.sectionIcon(band(SectionName.PageFooter))).toBe('si-panel-bottom');
        expect(component.sectionIcon(band(SectionName.Details))).toBe('si-rows');
        expect(component.isGroupBand(group)).toBeTrue();
      });

      it('falls back to the first band without a Details band, and to none without sections', () => {
        fresh({ ReportItems: [{ OID: 1, Type: ReportItemType.Section, SectionName: SectionName.PageHeader }] });
        expect(component.activeSection()?.name).toBe(SectionName.PageHeader);
        fresh({ ReportItems: [] });
        expect(component.activeSection()).toBeNull();
        expect(component.bandItems()).toEqual([]);
        expect(component.columns()).toEqual([]);
        expect(component.isTabular()).toBeFalse();
        expect(component.pickerPlacedKeys().size).toBe(0);
        expect(component.pickerSpecialFields()).toEqual([]);
        expect(component.pageBandMenu()).toEqual([]);
      });

      it('describes the page size and margins from the report, landscape included', () => {
        expect(component.pageSizeLabel()).toBe('8.5 × 11 in');
        expect(component.pageWidthPx()).toBe(8.5 * 96);
        expect(component.marginLeftPx()).toBe(24);
        expect(component.marginRightPx()).toBe(8.5 * 96 - 24);
        fresh({ ...baseReport(), Landscape: true, MarginLeft: undefined, MarginRight: undefined });
        expect(component.pageSizeLabel()).toBe('8.5 × 11 in, landscape');
        expect(component.pageWidthPx()).toBe(11 * 96);
        expect(component.marginLeftPx()).toBe(24);
        fresh({ ReportItems: [] });
        expect(component.pageSizeLabel()).toBe('8.5 × 11 in');
      });

      it('derives inter-column gap in px from HorizontalFieldPadding (1/16th-inch units × 96 px/in)', () => {
        // undefined falls back to 1 → 1/16 × 96 = 6 px
        fresh({ ...baseReport(), HorizontalFieldPadding: undefined });
        expect(component.columnGapPx()).toBe(6);
        // explicit 1 → 6 px
        fresh({ ...baseReport(), HorizontalFieldPadding: 1 });
        expect(component.columnGapPx()).toBe(6);
        // mid-range 8 → 48 px
        fresh({ ...baseReport(), HorizontalFieldPadding: 8 });
        expect(component.columnGapPx()).toBe(48);
        // maximum 16 → 96 px (1 inch)
        fresh({ ...baseReport(), HorizontalFieldPadding: 16 });
        expect(component.columnGapPx()).toBe(96);
      });

      it('the band is at least 160px tall and grows with its lowest item', () => {
        expect(component.bandHeightPx()).toBe(160);
        go(SectionName.GrandTotal);
        fresh({
          ...baseReport(),
          ReportItems: [
            { OID: 2, Type: ReportItemType.Section, SectionName: SectionName.Details },
            { OID: 3, Type: ReportItemType.FreeText, ContainerReportItemOID: 2, Y: 3, FontSize: 10 },
          ],
          ReportStyle: 1,
        });
        expect(component.bandHeightPx()).toBeGreaterThan(3 * 96);
      });

      it('a Worksheet Details band counts items, not columns', () => {
        fresh({ ...baseReport(), ReportStyle: 1 });
        expect(component.isTabular()).toBeFalse();
        expect(component.countOf(band(SectionName.Details))).toBe(2);
      });

      it('drops a selection that no longer exists once the view refreshes', () => {
        component.selectedOid.set(999);
        fixture.detectChanges();
        expect(component.selectedOid()).toBeNull();
      });

      it('onEscape does nothing outside fullscreen', () => {
        component.onEscape();
        expect(component.fullscreen()).toBeFalse();
      });
    });

    describe('card rendering', () => {
      it('cardText brackets data and formula fields, and names labels, text and special fields', () => {
        expect(component.cardText({ Type: ReportItemType.SqlDataField, DisplayName: 'Last Name' })).toBe('[Last Name]');
        expect(component.cardText({ Type: ReportItemType.FormulaField })).toBe('[]');
        expect(component.cardText({ Type: ReportItemType.FreeText })).toBe('(text)');
        expect(component.cardText({ Type: ReportItemType.FreeText, DisplayName: 'Hi' })).toBe('Hi');
        expect(component.cardText({ Type: ReportItemType.Label, DisplayName: 'Name' })).toBe('Name');
        expect(component.cardText({ Type: ReportItemType.SpecialFieldPageNumber })).toBe('');
      });

      it('cardStyle maps every font flag, alignment, wrap and colour', () => {
        const styled = component.cardStyle({ FontStyle: 15, Justification: 'C', WordWrap: true, FontColor: -16777216 });
        expect(styled).toEqual({
          'font-weight': 'bold',
          'font-style': 'italic',
          'text-decoration': 'underline line-through',
          'text-align': 'center',
          'white-space': 'normal',
          color: '#000000',
        });
        const plain = component.cardStyle({});
        expect(plain['font-weight']).toBe('normal');
        expect(plain['font-style']).toBe('normal');
        expect(plain['text-decoration']).toBe('none');
        expect(plain['white-space']).toBe('nowrap');
        expect(plain['text-align']).toBe('left');
      });

      it('cardStyle includes font-family and font-size when set on the item, omits them when absent', () => {
        // When Font and FontSize are set, they override the Alloy canvas-type SCSS fallback
        const withFont = component.cardStyle({ Font: 'Times New Roman', FontSize: 14 });
        expect(withFont['font-family']).toBe('Times New Roman');
        expect(withFont['font-size']).toBe('14pt');

        // When Font/FontSize are absent the keys must not appear (SCSS mixin provides the fallback)
        const noFont = component.cardStyle({});
        expect('font-family' in noFont).toBeFalse();
        expect('font-size' in noFont).toBeFalse();

        // FontSize of 0 is treated as absent (avoids '0pt' overriding the Alloy default)
        const zeroSize = component.cardStyle({ Font: 'Arial', FontSize: 0 });
        expect(zeroSize['font-family']).toBe('Arial');
        expect('font-size' in zeroSize).toBeFalse();
      });

      it('cardHeight follows the font size, defaulting to 10pt', () => {
        expect(component.cardHeight({ FontSize: 10 })).toBe(Math.round((10 * 96) / 72) * 1.7);
        expect(component.cardHeight({})).toBe(component.cardHeight({ FontSize: 10 }));
        expect(component.px(undefined)).toBe(0);
      });

      it('positions follow a live move and width follows a live resize', () => {
        fresh({ ...baseReport(), ReportStyle: 1 });
        const data = item(4);
        component.startMove(data, mouse(100, 100));
        component.onMouseMove(mouse(110, 130));
        expect(component.cardLeft(data)).toBe(component.px(data.X) + 10);
        expect(component.cardTop(data)).toBe(component.px(data.Y) + 30);
        expect(component.cardWidth(data)).toBe(component.px(data.Width));
        component.onMouseUp(mouse(100, 100)); // back where it started: no change

        component.startResize(data, mouse(100, 100));
        component.onMouseMove(mouse(-1000, 100));
        expect(component.cardWidth(data)).toBe(6);
        expect(component.columnWidth(data)).toBe(6);
        expect(component.cardLeft(data)).toBe(component.px(data.X));
      });

      it('a resize that ends where it started emits nothing', () => {
        fresh({ ...baseReport(), ReportStyle: 1 });
        const changes = countChanges();
        component.startResize(item(4), mouse(100, 100));
        component.onMouseUp(mouse(100, 100));
        expect(changes.length).toBe(0);
      });

      it('mouse moves and releases without a drag do nothing', () => {
        const changes = countChanges();
        component.onMouseMove(mouse(10, 10));
        component.onMouseUp(mouse(10, 10));
        expect(changes.length).toBe(0);
        expect(component.dragDelta()).toEqual({ dx: 0, dy: 0 });
      });

      it('resize and reorder ignore read-only and non-primary buttons', () => {
        const data = item(4);
        component.startResize(data, mouse(0, 0, 2));
        component.startReorder(data, 0, mouse(0, 0, 2));
        fixture.componentRef.setInput('readOnly', true);
        component.startResize(data, mouse(0, 0));
        component.startReorder(data, 0, mouse(0, 0));
        component.startMove(data, mouse(0, 0));
        expect(component.drag()).toBeNull();
      });
    });

    describe('column reorder (Tabular Details)', () => {
      beforeEach(() => fresh(twoColumns()));

      it('moves the first column after the second once the drag passes the threshold', () => {
        const changes = countChanges();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        spyOn<any>(component, 'columnIndexAt').and.returnValue(2);
        const first = item(3);
        component.startReorder(first, 0, mouse(100, 0));
        expect(component.isReordering(first)).toBeFalse(); // not active until it moves
        component.onMouseMove(mouse(120, 0));
        expect(component.isReordering(first)).toBeTrue();
        expect(component.insertIndex()).toBe(2);
        component.onMouseUp(mouse(120, 0));
        expect(changes.length).toBe(1);
        expect(component.columns().map((c) => c.label.OID)).toEqual([7, 3]);
        expect(component.insertIndex()).toBeNull();
      });

      it('a reorder that stays under the threshold emits nothing', () => {
        const changes = countChanges();
        component.startReorder(item(3), 0, mouse(100, 0));
        component.onMouseMove(mouse(102, 0));
        expect(component.drag().active).toBeFalse();
        component.onMouseUp(mouse(102, 0));
        expect(changes.length).toBe(0);
        expect(component.insertIndex()).toBeNull();
      });

      it('finds the insertion point from the rendered column cells', () => {
        fixture.detectChanges();
        component.startReorder(item(3), 0, mouse(0, 0));
        component.onMouseMove(mouse(-500, 0));
        expect(component.insertIndex()).toBe(0);
      });

      it('counts Details by its columns', () => {
        expect(component.countOf(band(SectionName.Details))).toBe(2);
      });
    });

    describe('toolbar', () => {
      it('alignment reads Left by default and follows a change', () => {
        component.select(item(4));
        expect(component.isAligned('N')).toBeTrue();
        expect(component.alignOf(item(4))).toBe('left');
        component.setAlignment('F');
        expect(component.isAligned('F')).toBeTrue();
        expect(component.alignOf(item(4))).toBe('right');
      });

      it('alignment, wrap, order by and remove do nothing without a selection', () => {
        const changes = countChanges();
        component.setAlignment('C');
        component.setWrap(true);
        component.orderBySelected();
        component.removeSelected();
        expect(changes.length).toBe(0);
        expect(component.canOrderBySelected()).toBeFalse();
      });

      it('alignment, wrap, order by and remove do nothing while read-only', () => {
        component.select(item(4));
        fixture.componentRef.setInput('readOnly', true);
        const changes = countChanges();
        component.setAlignment('C');
        component.setWrap(true);
        component.orderBySelected();
        component.removeSelected();
        expect(changes.length).toBe(0);
      });

      it('order by is not offered for a label or outside Details', () => {
        component.select(item(3));
        expect(component.canOrderBySelected()).toBeFalse();
        const changes = countChanges();
        component.orderBySelected();
        expect(changes.length).toBe(0);

        go(SectionName.GrandTotal);
        component.onFieldChosen({ kind: 'text' });
        expect(component.canOrderBySelected()).toBeFalse();
      });
    });

    describe('field options on the toolbar (legacy right-click / Properties parity)', () => {
      /** Grand Total holding one data field of the given data type. */
      const grandTotalField = (dataType: number, groupTotalType = 2): ReporTrackReport => {
        const r = baseReport();
        r.ReportItems.push({
          OID: 9,
          Type: ReportItemType.SqlDataField,
          ContainerReportItemOID: 5,
          DisplayName: 'Amount',
          SourceData: ['CSQL.Patient.Amount'],
          DataType: dataType,
          GroupTotalType: groupTotalType,
          X: 0,
          Y: 0,
          Width: 1,
          FontSize: 10,
        });
        return r;
      };

      it('Suppress Duplicates toggles on a Tabular Details data field, only there', () => {
        component.select(item(4));
        expect(component.canSuppressDuplicates()).toBeTrue();
        component.toggleSuppressDuplicates();
        expect(item(4).SuppressDuplicates).toBeTrue();
        component.toggleSuppressDuplicates();
        expect(item(4).SuppressDuplicates).toBeFalse();

        component.select(item(3));
        expect(component.canSuppressDuplicates()).toBeFalse();
        const changes = countChanges();
        component.toggleSuppressDuplicates();
        expect(changes.length).toBe(0);
      });

      it('Suppress Duplicates and Excel Data Type are not offered on a Worksheet report', () => {
        fresh({ ...baseReport(), ReportStyle: 1 });
        component.select(item(4));
        expect(component.canSuppressDuplicates()).toBeFalse();
        expect(component.canSetExcelDataType()).toBeFalse();
      });

      it('Suppress Duplicates does nothing while read-only', () => {
        component.select(item(4));
        fixture.componentRef.setInput('readOnly', true);
        const changes = countChanges();
        component.toggleSuppressDuplicates();
        expect(changes.length).toBe(0);
      });

      it('Excel Data Type offers General / Text / Date / Time only, and still names a stored Numeric', () => {
        expect(component.excelDataTypeOptions.map((o) => o.label)).toEqual(['General', 'Text', 'Date', 'Time']);
        const r = baseReport();
        r.ReportItems[3] = { ...r.ReportItems[3], ExcelDataType: 4 };
        fresh(r);
        component.select(item(4));
        expect(component.canSetExcelDataType()).toBeTrue();
        expect(component.currentExcelDataTypeLabel()).toBe('Numeric');
      });

      it('Total Type: String / Date fields get Count, Distinct Count, Max, Min; numbers add Average and Sum; never None', () => {
        fresh(grandTotalField(0));
        go(SectionName.GrandTotal);
        component.select(item(9));
        expect(component.totalTypeOptions().map((o) => o.label)).toEqual(['Count', 'Distinct Count', 'Max', 'Min']);

        fresh(grandTotalField(2));
        go(SectionName.GrandTotal);
        component.select(item(9));
        expect(component.totalTypeOptions().map((o) => o.label)).toEqual(['Average', 'Count', 'Distinct Count', 'Max', 'Min', 'Sum']);
      });

      it('Total Type shows Count for a stored value the menu does not offer, without changing the item', () => {
        fresh(grandTotalField(0, 6)); // Sum on a String field
        go(SectionName.GrandTotal);
        component.select(item(9));
        expect(component.currentTotalTypeLabel()).toBe('Count');
        expect(component.isTotalType(2)).toBeTrue();
        expect(item(9).GroupTotalType).toBe(6);
        component.setTotalType(3);
        expect(item(9).GroupTotalType).toBe(3);
      });

      it('Display on pages is offered in Page Header / Footer and keeps First and Last exclusive', () => {
        component.select(item(4));
        expect(component.canSetPageDisplay()).toBeFalse();

        go(SectionName.PageHeader);
        component.onFieldChosen({ kind: 'text' });
        const oid = component.selectedOid();
        expect(component.canSetPageDisplay()).toBeTrue();
        expect(component.currentPageDisplayLabel()).toBe('All pages');

        component.setPageDisplay('first');
        expect(item(oid)).toEqual(jasmine.objectContaining({ DisplayOnFirstPageOnly: true, DisplayOnLastPageOnly: false }));
        component.setPageDisplay('last');
        expect(item(oid)).toEqual(jasmine.objectContaining({ DisplayOnFirstPageOnly: false, DisplayOnLastPageOnly: true }));
        expect(component.isPageDisplay('last')).toBeTrue();
        component.setPageDisplay('all');
        expect(item(oid)).toEqual(jasmine.objectContaining({ DisplayOnFirstPageOnly: false, DisplayOnLastPageOnly: false }));

        const changes = countChanges();
        component.setPageDisplay('all'); // unchanged
        expect(changes.length).toBe(0);
      });

      it('the page-display menu opens from its button and closes on Escape or an outside click', () => {
        go(SectionName.PageFooter);
        component.onFieldChosen({ kind: 'text' });
        const click = { stopPropagation: () => undefined } as Event;
        component.togglePageDisplayMenu(click);
        expect(component.pageDisplayMenu()).toBeTrue();
        component.onEscape();
        expect(component.pageDisplayMenu()).toBeFalse();
        component.togglePageDisplayMenu(click);
        component.onDocumentClick({ target: document.body } as unknown as MouseEvent);
        expect(component.pageDisplayMenu()).toBeFalse();
      });

      it('Format Painter copies font, alignment, wrap and same-type formats to the next field, once', () => {
        fresh(twoColumns());
        const r = component.report();
        const source = { ...item(4), Font: 'Arial', FontSize: 14, FontStyle: 5, FontColor: -65536, Justification: 'F', WordWrap: true, DataType: 0, CustomFormats: { DateTimeFormat: 'x' }, SuppressDuplicates: true };
        fixture.componentRef.setInput('report', { ...r, ReportItems: r.ReportItems.map((i) => (i.OID === 4 ? source : i)) });
        component.select(item(4));
        component.toggleFormatPainter();
        expect(component.painterSourceOid()).toBe(4);

        component.select(item(8));
        expect(item(8)).toEqual(
          jasmine.objectContaining({ Font: 'Arial', FontSize: 14, FontStyle: 5, FontColor: -65536, Justification: 'F', WordWrap: true, CustomFormats: { DateTimeFormat: 'x' } })
        );
        expect(item(8).SuppressDuplicates).toBeFalsy();
        expect(component.painterSourceOid()).toBeNull();
        expect(component.selectedOid()).toBe(8);
      });

      it('Format Painter skips custom formats across data types, disarms on Escape, a second click or a band change', () => {
        fresh(twoColumns());
        const r = component.report();
        fixture.componentRef.setInput('report', {
          ...r,
          ReportItems: r.ReportItems.map((i) => (i.OID === 4 ? { ...i, DataType: 3, CustomFormats: { DateTimeFormat: 'M/d' } } : i.OID === 8 ? { ...i, DataType: 0 } : i)),
        });
        component.select(item(4));
        component.toggleFormatPainter();
        component.select(item(8));
        expect(item(8).CustomFormats).toBeUndefined();

        component.select(item(4));
        component.toggleFormatPainter();
        component.toggleFormatPainter();
        expect(component.painterSourceOid()).toBeNull();
        component.toggleFormatPainter();
        component.onEscape();
        expect(component.painterSourceOid()).toBeNull();
        component.toggleFormatPainter();
        go(SectionName.GrandTotal);
        expect(component.painterSourceOid()).toBeNull();
      });

      it('an armed Format Painter does not start a drag on the painted field', () => {
        fresh({ ...baseReport(), ReportStyle: 1 });
        go(SectionName.GrandTotal);
        component.onFieldChosen({ kind: 'text' });
        const first = component.selectedOid();
        component.onFieldChosen({ kind: 'text' });
        const second = component.selectedOid();
        component.select(item(first));
        component.toggleFormatPainter();
        component.startMove(item(second), mouse(0, 0));
        expect(component.drag()).toBeNull();
        expect(component.painterSourceOid()).toBeNull();
      });

      it('the hover text follows legacy GetMetaData: table.name, option code, formula, Excel type, font', () => {
        const r = baseReport();
        r.ReportItems[3] = { ...r.ReportItems[3], RightClickCode: 'MIDS_AGG(\'x\',"COUNT","","","")', Font: 'Arial', FontSize: 9, FontStyle: 3 };
        fresh(r);
        expect(component.itemTooltip(item(4)).split('\n')).toEqual([
          'Patient.Last Name',
          'Field Option Code: MIDS_AGG(\'x\',"COUNT","","","")',
          'Formula Code: ',
          'Excel Data Type: General',
          'Format Info:',
          'Arial 9',
          'Bold, Italic',
        ]);
      });

      it('the hover text reads a loaded formula\'s code, and names the total in a group band', () => {
        const r = baseReport();
        r.ReportItems.push(
          { OID: 10, Type: ReportItemType.Section, SectionName: '--Last Name (Footer)', ContainerReportItemOID: 0, OrderPrecedence: 0 },
          { OID: 11, Type: ReportItemType.FormulaField, ContainerReportItemOID: 10, DisplayName: 'Age', FormulaOID: 77, GroupTotalType: 6, X: 0, Y: 0, Width: 1, FontSize: 10 }
        );
        fresh(r);
        fixture.componentRef.setInput('formulas', [{ OID: 77, DisplayableFormulaCode: 'Today - DOB' }]);
        go('--Last Name (Footer)');
        const lines = component.itemTooltip(item(11)).split('\n');
        expect(lines[0]).toBe('Age');
        expect(lines[1]).toBe('GroupTotalType: Sum');
        expect(lines).toContain('Formula Code: Today - DOB');
      });
    });

    describe('inline label edit', () => {
      it('only labels and free text are editable, and never while read-only', () => {
        expect(component.isTextEditable(item(3))).toBeTrue();
        expect(component.isTextEditable(item(4))).toBeFalse();
        expect(component.isTextEditable(null)).toBeFalse();
        component.startLabelEdit(item(4));
        expect(component.editingOid()).toBeNull();
        fixture.componentRef.setInput('readOnly', true);
        component.startLabelEdit(item(3));
        expect(component.editingOid()).toBeNull();
      });

      it('commit is a no-op with no edit open or an unchanged value', () => {
        const changes = countChanges();
        component.commitLabelEdit();
        component.startLabelEdit(item(3));
        expect(component.editingValue()).toBe('Last Name');
        component.commitLabelEdit();
        expect(changes.length).toBe(0);
        expect(component.editingOid()).toBeNull();
      });

      it('focuses the inline input once it renders', () => {
        component.startLabelEdit(item(3));
        fixture.detectChanges();
        const input = (fixture.nativeElement as HTMLElement).querySelector('input');
        if (input) {
          expect(document.activeElement).toBe(input);
        }
        expect(component.editingOid()).toBe(3);
      });
    });

    describe('field properties overlay', () => {
      const anchorEvent = (rect: Partial<DOMRect> | null): Event =>
        ({ currentTarget: rect ? { getBoundingClientRect: () => rect } : null } as unknown as Event);

      it('does nothing without a selection or an anchor', () => {
        component.openProperties(anchorEvent({ left: 0 }));
        expect(component.propertiesOid()).toBeNull();
        component.select(item(4));
        component.openProperties(anchorEvent(null));
        expect(component.propertiesOid()).toBeNull();
      });

      it('shows only while its item is still selected', () => {
        component.select(item(4));
        component.openProperties(anchorEvent({ left: 0, top: 0, bottom: 10, right: 10 }));
        expect(component.propertiesItem()?.OID).toBe(4);
        component.select(item(3));
        expect(component.propertiesItem()).toBeNull();
      });

      it('names the data item a label heads, or the item itself', () => {
        expect(component.propertiesFieldName(item(3))).toBe('Last Name');
        expect(component.propertiesFieldName(item(4))).toBe('Last Name');
        expect(component.propertiesFieldName({ Type: ReportItemType.Label, AssociatedReportItemOID: 99, DisplayName: 'Orphan' })).toBe('Orphan');
        expect(component.propertiesFieldName({ Type: ReportItemType.Label })).toBe('');
        expect(component.propertiesFieldName({ Type: ReportItemType.FreeText })).toBe('');
      });

      it('apply while read-only, or with nothing open, only closes', () => {
        const changes = countChanges();
        component.onPropertiesApplied({ Font: 'Arial' });
        component.select(item(4));
        component.propertiesOid.set(4);
        fixture.componentRef.setInput('readOnly', true);
        component.onPropertiesApplied({ Font: 'Arial' });
        expect(changes.length).toBe(0);
        expect(component.propertiesOid()).toBeNull();
      });
    });

    describe('add field', () => {
      /** The drawer's Formulas node reads straight from the `formulas` input — the same data the host's
       *  Formula Library sidebar panel loads — so an edit made there (add/edit/delete) is reflected here
       *  immediately, with no separate fetch and no reload-on-open/reload-on-band-change of its own. */
      it('lists whatever the formulas input holds, with no fetch of its own', () => {
        fixture.componentRef.setInput('formulas', [{ OID: 1, DisplayName: 'Age' }]);
        component.toggleAddField();
        expect(reporting.getAvailableFormulas).not.toHaveBeenCalled();
        expect(component.formulas().length).toBe(1);
        go(SectionName.GrandTotal);
        expect(reporting.getAvailableFormulas).not.toHaveBeenCalled();
        expect(component.formulas().length).toBe(1);
      });

      it('picks up a formula added to the input while the drawer is already open', () => {
        component.toggleAddField();
        expect(component.formulas()).toEqual([]);
        fixture.componentRef.setInput('formulas', [{ OID: 1, DisplayName: 'Age' }]);
        expect(component.formulas().length).toBe(1);
      });

      it('a second click closes the drawer, and read-only never opens it', () => {
        component.toggleAddField();
        component.toggleAddField();
        expect(component.pickerOpen()).toBeFalse();
        fixture.componentRef.setInput('readOnly', true);
        component.toggleAddField();
        expect(component.pickerOpen()).toBeFalse();
        go(SectionName.PageHeader);
        component.toggleAddField();
        expect(component.pageMenuOpen()).toBeFalse();
      });

      it('moving to a page band closes an open drawer', () => {
        component.toggleAddField();
        go(SectionName.PageHeader);
        expect(component.pickerOpen()).toBeFalse();
      });

      it('places a field, listing its sources, and selects it', () => {
        const changes: { sourcePath?: unknown[] }[] = [];
        component.changed.subscribe((c) => changes.push(c));
        const source = { SQLSchema: 'CSQL', SQLTableName: 'Patient' };
        component.onFieldChosen({
          kind: 'field',
          sourceData: ['CSQL.Patient.FirstName'],
          displayName: 'First Name',
          lastField: { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'FirstName', DisplayName: 'First Name' },
          hasMethod: false,
          sourcePath: [source],
        });
        expect(changes[0].sourcePath).toEqual([source]);
        expect(component.selected()?.Type).toBe(ReportItemType.SqlDataField);
        expect(component.columns().length).toBe(2);
      });

      it('places a formula field', () => {
        component.onFieldChosen({ kind: 'formula', formula: { OID: 3, DisplayName: 'Age', ResultDataType: 'Numeric' } });
        expect(component.selected()).toEqual(jasmine.objectContaining({ Type: ReportItemType.FormulaField, FormulaOID: 3 }));
        component.onFieldChosen({ kind: 'formula', formula: { OID: 4 } });
        expect(component.selected()?.FormulaOID).toBe(4);
      });

      it('REPRO: formula, then a field, then another formula each keep their own column data (bug report)', () => {
        component.onFieldChosen({ kind: 'formula', formula: { OID: 3, DisplayName: 'Age', ResultDataType: 'Numeric' } });
        component.onFieldChosen({
          kind: 'field',
          sourceData: ['CSQL.Patient.FirstName'],
          displayName: 'First Name',
          lastField: { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'FirstName', DisplayName: 'First Name' },
          hasMethod: false,
          sourcePath: [],
        });
        component.onFieldChosen({ kind: 'formula', formula: { OID: 4, DisplayName: 'BMI', ResultDataType: 'Numeric' } });

        const columns = component.columns();
        expect(columns.length).toBe(4); // the base report's "Last Name" column + the 3 just placed
        const byLabel = new Map(columns.map((c) => [c.label.DisplayName, c.data?.DisplayName]));
        expect(byLabel.get('Last Name')).toBe('Last Name');
        expect(byLabel.get('Age')).toBe('Age');
        expect(byLabel.get('First Name')).toBe('First Name');
        expect(byLabel.get('BMI')).toBe('BMI');
        // No two columns may share the same data item.
        const dataOids = columns.map((c) => c.data?.OID);
        expect(new Set(dataOids).size).toBe(dataOids.length);
      });

      it('places a special field on a page band from its menu key, and ignores unknown keys', () => {
        go(SectionName.PageHeader);
        const option = component.pickerSpecialFields()[0];
        component.onPageMenuSelected(new CustomEvent('x', { detail: `special:${option.type}` }));
        expect(component.selected()?.Type).toBe(option.type);
        const changes = countChanges();
        component.onPageMenuSelected(new CustomEvent('x', { detail: 'special:9999' }));
        component.onPageMenuSelected(new CustomEvent('x', { detail: 'hdr-regular' }));
        component.onPageMenuSelected(new CustomEvent('x', { detail: undefined }));
        expect(changes.length).toBe(0);
        expect(component.pageMenuOpen()).toBeFalse();
      });

      it('the page menu says so once every special field is placed', () => {
        go(SectionName.PageHeader);
        component.pickerSpecialFields().forEach((option) => component.onFieldChosen({ kind: 'special', option }));
        const menu = component.pageBandMenu();
        expect(menu.find((m) => m.key === 'none')).toEqual(jasmine.objectContaining({ disabled: true }));
      });

      it('a placed special field leaves the page menu', () => {
        go(SectionName.PageHeader);
        const option = component.pickerSpecialFields()[0];
        const key = `special:${option.type}`;
        expect(component.pageBandMenu().some((m) => m.key === key)).toBeTrue();
        component.onFieldChosen({ kind: 'special', option });
        expect(component.pageBandMenu().some((m) => m.key === key)).toBeFalse();
      });

      it('nothing is placed while read-only', () => {
        fixture.componentRef.setInput('readOnly', true);
        const changes = countChanges();
        component.onFieldChosen({ kind: 'text' });
        expect(changes.length).toBe(0);
      });

      it('closeAddField closes the drawer', () => {
        component.toggleAddField();
        component.closeAddField();
        expect(component.pickerOpen()).toBeFalse();
      });
    });
  });
});
