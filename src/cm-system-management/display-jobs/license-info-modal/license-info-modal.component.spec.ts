import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DraggableDirective } from 'src/cm-core/directives/draggable.directive';
import { LicenseInfoModalComponent } from './license-info-modal.component';
import { LicenseInfoModalTestIds } from './license-info-modal.testids';

/**
 * License Information dialog (D-1) — legacy's read-only third `JobStatus` tab, moved into a modal.
 *
 * The logic under test is `ngOnInit`'s caption split: the blob's value-less first line becomes the grid's
 * caption rather than a data row. All three arms matter, because the middle one (first line HAS a value)
 * would silently swallow a real data row if it were folded into the caption branch.
 */
describe('LicenseInfoModalComponent', () => {
  let component: LicenseInfoModalComponent;
  let fixture: ComponentFixture<LicenseInfoModalComponent>;
  let modalRefMock: jasmine.SpyObj<BsModalRef>;

  const byTestId = (id: string) => fixture.debugElement.query(By.css(`[data-testid="${id}"]`));

  beforeEach(async () => {
    modalRefMock = jasmine.createSpyObj<BsModalRef>('BsModalRef', ['hide']);

    await TestBed.configureTestingModule({
      imports: [LicenseInfoModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRefMock }],
    }).compileComponents();

    fixture = TestBed.createComponent(LicenseInfoModalComponent);
    component = fixture.componentInstance;
  });

  // ---------------------------------------------------------------------------------------------
  // INITIAL STATE
  // ---------------------------------------------------------------------------------------------

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    // Verifies the pre-init defaults. `licenseBlob` is set through the modal's `initialState`, so it must
    // start as an empty string rather than undefined — `parseLicenseBlob` is called with it directly.
    it('should default its state before init', () => {
      expect(component.licenseBlob).toBe('');
      expect(component.rows).toEqual([]);
      expect(component.captionText).toBe('');
    });

    // Verifies the shared test-id constants are used rather than inline literals.
    it('should expose the shared test-id constants', () => {
      expect(component['testIds']).toBe(LicenseInfoModalTestIds);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // ngOnInit — the caption/rows split, all three arms
  // ---------------------------------------------------------------------------------------------

  describe('ngOnInit()', () => {
    // Verifies the caption arm: a value-less first line is lifted out as the caption and dropped from
    // the rows, matching the design's treatment of `Local view of license use.`
    it('should lift a value-less first line into the caption', () => {
      component.licenseBlob = 'Local view of license use.\n250   Licensed users\n12   Current users';

      component.ngOnInit();

      expect(component.captionText).toBe('Local view of license use.');
      expect(component.rows.length).toBe(2);
      expect(component.rows[0]).toEqual({ description: 'Licensed users', value: '250' });
      expect(component.rows[1]).toEqual({ description: 'Current users', value: '12' });
    });

    // Verifies the else arm when the first line DOES have a value: it stays a data row and no caption is
    // set. Folding this into the caption branch would silently lose the first license figure.
    it('should keep a valued first line as a data row with no caption', () => {
      component.licenseBlob = '250   Licensed users\n12   Current users';

      component.ngOnInit();

      expect(component.captionText).toBe('');
      expect(component.rows.length).toBe(2);
      expect(component.rows[0]).toEqual({ description: 'Licensed users', value: '250' });
    });

    // Verifies the else arm's `first ? … : []` guard for an empty blob.
    it('should leave rows empty for an empty blob', () => {
      component.licenseBlob = '';

      component.ngOnInit();

      expect(component.captionText).toBe('');
      expect(component.rows).toEqual([]);
    });

    // Verifies a whitespace-only blob is also empty, since parseLicenseBlob filters blank lines.
    it('should leave rows empty for a whitespace-only blob', () => {
      component.licenseBlob = '   \n\n  ';

      component.ngOnInit();

      expect(component.rows).toEqual([]);
    });

    // Verifies a blob that is ONLY a caption line yields a caption and no rows — the boundary between
    // the two branches, where `rest` is empty.
    it('should set the caption and no rows for a caption-only blob', () => {
      component.licenseBlob = 'Local view of license use.';

      component.ngOnInit();

      expect(component.captionText).toBe('Local view of license use.');
      expect(component.rows).toEqual([]);
    });

    // Verifies a single valued line with no caption.
    it('should produce one row for a single valued line', () => {
      component.licenseBlob = '250   Licensed users';

      component.ngOnInit();

      expect(component.captionText).toBe('');
      expect(component.rows).toEqual([{ description: 'Licensed users', value: '250' }]);
    });

    // Verifies CRLF blobs work, since the comment notes the server's blob arrives with CRLFs intact.
    it('should handle a CRLF blob', () => {
      component.licenseBlob = 'Local view of license use.\r\n250   Licensed users';

      component.ngOnInit();

      expect(component.captionText).toBe('Local view of license use.');
      expect(component.rows.length).toBe(1);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // PUBLIC METHODS
  // ---------------------------------------------------------------------------------------------

  describe('close()', () => {
    // Verifies close delegates to the modal ref rather than emitting — this dialog owns its dismissal.
    it('should hide the modal', () => {
      component.close();

      expect(modalRefMock.hide).toHaveBeenCalledTimes(1);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // TEMPLATE
  // ---------------------------------------------------------------------------------------------

  describe('TEMPLATE', () => {
    // Verifies the caption renders only when set (@if both arms).
    it('should render the caption when set', () => {
      component.licenseBlob = 'Local view of license use.\n250   Licensed users';
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('.license-caption')).nativeElement.textContent.trim()).toBe(
        'Local view of license use.'
      );
    });

    it('should not render the caption when absent', () => {
      component.licenseBlob = '250   Licensed users';
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('.license-caption'))).toBeNull();
    });

    // Verifies the grid renders when there are rows, with one row element per parsed line and the
    // index-composed test ids the e2e page object keys off.
    it('should render a grid row per parsed line with index-composed test ids', () => {
      component.licenseBlob = '250   Licensed users\n12   Current users';
      fixture.detectChanges();

      expect(byTestId(LicenseInfoModalTestIds.grid)).toBeTruthy();
      expect(byTestId(`${LicenseInfoModalTestIds.row}-0`)).toBeTruthy();
      expect(byTestId(`${LicenseInfoModalTestIds.row}-1`)).toBeTruthy();
      expect(byTestId(`${LicenseInfoModalTestIds.row}-2`)).toBeNull();
    });

    // Verifies description and value land in the right cells — the value-first parse means a swap here
    // would render the columns transposed while still "working".
    it('should render the description and value in their own cells', () => {
      component.licenseBlob = '250   Licensed users';
      fixture.detectChanges();

      const cells = byTestId(`${LicenseInfoModalTestIds.row}-0`).queryAll(By.css('td'));
      expect(cells[0].nativeElement.textContent.trim()).toBe('Licensed users');
      expect(cells[1].nativeElement.textContent.trim()).toBe('250');
    });

    // Verifies the empty arm shows an explanation rather than an empty dialog.
    it('should show the empty message when nothing was returned', () => {
      component.licenseBlob = '';
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('.license-empty')).nativeElement.textContent.trim()).toBe(
        'No license information was returned.'
      );
      expect(byTestId(LicenseInfoModalTestIds.grid)).toBeNull();
    });

    // Verifies both dismissal affordances reach close().
    it('should hide the modal from the close icon', () => {
      fixture.detectChanges();

      byTestId(LicenseInfoModalTestIds.closeIcon).nativeElement.click();

      expect(modalRefMock.hide).toHaveBeenCalledTimes(1);
    });

    it('should hide the modal from the Close button', () => {
      fixture.detectChanges();

      byTestId(LicenseInfoModalTestIds.closeBtn).nativeElement.click();

      expect(modalRefMock.hide).toHaveBeenCalledTimes(1);
    });

    // Verifies `appDraggable` on the modal header actually MATCHES a directive.
    //
    // This is a regression guard, not a formality: the component is standalone and originally imported
    // only CommonModule/AlloyFormsModule/TableModule, so the attribute matched nothing and was silently
    // ignored — no build error, the dialog simply wasn't draggable. Querying by directive type fails if
    // the import is ever dropped again.
    it('should apply the draggable directive to the modal header', () => {
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.directive(DraggableDirective))).toBeTruthy();
    });
  });
});
