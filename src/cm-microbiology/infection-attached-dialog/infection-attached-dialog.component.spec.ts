import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { MicroInfectionEpisode } from 'projects/cm-midas-api';
import { InfectionAttachedDialogComponent } from './infection-attached-dialog.component';

describe('InfectionAttachedDialogComponent', () => {
  let component: InfectionAttachedDialogComponent;
  let fixture: ComponentFixture<InfectionAttachedDialogComponent>;
  let bsModalRefMock: { hide: jasmine.Spy };

  /** Minimal attached episode; override only what a test cares about. */
  const buildEpisode = (over: Partial<MicroInfectionEpisode> = {}): MicroInfectionEpisode =>
    ({
      OID: 1,
      Date: '2026-01-15',
      Infection: { Name: 'UTI' },
      InfectionType: { Name: 'Primary' },
      ...over,
    }) as MicroInfectionEpisode;

  beforeEach(async () => {
    bsModalRefMock = { hide: jasmine.createSpy('hide') };

    await TestBed.configureTestingModule({
      imports: [InfectionAttachedDialogComponent],
      providers: [{ provide: BsModalRef, useValue: bsModalRefMock }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(InfectionAttachedDialogComponent);
    component = fixture.componentInstance;
  });

  // INITIAL STATE
  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should default attachedEpisodes and importedEpisodes to empty arrays', () => {
      expect(component.attachedEpisodes).toEqual([]);
      expect(component.importedEpisodes).toEqual([]);
    });

    it('should default patientInfo to an empty string', () => {
      expect(component.patientInfo).toBe('');
    });

    it('should default rows to an empty array and selectedRow to null', () => {
      expect(component.rows()).toEqual([]);
      expect(component.selectedRow()).toBeNull();
    });

    it('should default selectedEpisodeOID to 0', () => {
      expect(component.selectedEpisodeOID).toBe(0);
    });
  });

  // ngOnInit
  describe('ngOnInit()', () => {
    it('should build a row per attached episode with Flag "A" when not imported', () => {
      component.attachedEpisodes = [buildEpisode()];
      component.importedEpisodes = [];

      component.ngOnInit();

      expect(component.rows()).toEqual([
        { OID: 1, Date: '2026-01-15', Infection: 'UTI', InfectionType: 'Primary', Flag: 'A' },
      ]);
    });

    it('should mark a row Flag "A/I" when its OID is also in importedEpisodes', () => {
      component.attachedEpisodes = [buildEpisode({ OID: 5 })];
      component.importedEpisodes = [buildEpisode({ OID: 5 })];

      component.ngOnInit();

      expect(component.rows()[0].Flag).toBe('A/I');
    });

    it('should default Date, Infection and InfectionType to empty strings when missing', () => {
      component.attachedEpisodes = [
        { OID: 2 } as MicroInfectionEpisode,
      ];
      component.importedEpisodes = [];

      component.ngOnInit();

      expect(component.rows()[0]).toEqual({
        OID: 2,
        Date: '',
        Infection: '',
        InfectionType: '',
        Flag: 'A',
      });
    });

    it('should select the first row when episodes are present', () => {
      const first = buildEpisode({ OID: 1 });
      const second = buildEpisode({ OID: 2 });
      component.attachedEpisodes = [first, second];
      component.importedEpisodes = [];

      component.ngOnInit();

      expect(component.selectedRow()?.OID).toBe(1);
    });

    it('should leave selectedRow null when there are no attached episodes', () => {
      component.attachedEpisodes = [];
      component.importedEpisodes = [];

      component.ngOnInit();

      expect(component.rows()).toEqual([]);
      expect(component.selectedRow()).toBeNull();
    });

    it('should not throw when attachedEpisodes and importedEpisodes are undefined', () => {
      component.attachedEpisodes = undefined as unknown as MicroInfectionEpisode[];
      component.importedEpisodes = undefined as unknown as MicroInfectionEpisode[];

      expect(() => component.ngOnInit()).not.toThrow();
      expect(component.rows()).toEqual([]);
    });
  });

  // onRowSelect
  describe('onRowSelect()', () => {
    it('should store the clicked row as selectedRow', () => {
      const row = { OID: 1, Date: '', Infection: '', InfectionType: '', Flag: 'A' };
      component.onRowSelect(row);
      expect(component.selectedRow()).toBe(row);
    });
  });

  // onRowDblClick
  describe('onRowDblClick()', () => {
    it('should select the row and confirm via ok()', () => {
      const row = { OID: 3, Date: '', Infection: '', InfectionType: '', Flag: 'A' };

      component.onRowDblClick(row);

      expect(component.selectedRow()).toBe(row);
      expect(component.selectedEpisodeOID).toBe(3);
      expect(bsModalRefMock.hide).toHaveBeenCalledTimes(1);
    });
  });

  // ok
  describe('ok()', () => {
    it('should set selectedEpisodeOID from the selected row and hide the modal', () => {
      component.onRowSelect({ OID: 7, Date: '', Infection: '', InfectionType: '', Flag: 'A' });

      component.ok();

      expect(component.selectedEpisodeOID).toBe(7);
      expect(bsModalRefMock.hide).toHaveBeenCalledTimes(1);
    });

    it('should default selectedEpisodeOID to 0 when no row is selected', () => {
      component.ok();

      expect(component.selectedEpisodeOID).toBe(0);
      expect(bsModalRefMock.hide).toHaveBeenCalledTimes(1);
    });
  });

  // cancel
  describe('cancel()', () => {
    it('should reset selectedEpisodeOID to 0 and hide the modal', () => {
      component.onRowSelect({ OID: 9, Date: '', Infection: '', InfectionType: '', Flag: 'A' });
      component.ok();

      component.cancel();

      expect(component.selectedEpisodeOID).toBe(0);
      expect(bsModalRefMock.hide).toHaveBeenCalledTimes(2);
    });
  });

  // TEMPLATE INTERACTIONS
  describe('TEMPLATE INTERACTIONS', () => {
    it('should render without error when rows are present', () => {
      component.attachedEpisodes = [buildEpisode()];
      component.importedEpisodes = [];
      component.ngOnInit();
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    it('should render without error when there are no rows', () => {
      expect(() => fixture.detectChanges()).not.toThrow();
    });
  });

  // COLUMN HEADERS – the flag column was relabelled from "Flag" to "Attach/Import"
  describe('COLUMN HEADERS', () => {
    /** Trimmed text of every rendered header cell. */
    const headerTexts = (): string[] =>
      Array.from(fixture.nativeElement.querySelectorAll('th')).map((th) =>
        (th as HTMLElement).textContent.trim()
      );

    beforeEach(() => {
      component.attachedEpisodes = [buildEpisode()];
      component.importedEpisodes = [];
      component.ngOnInit();
      fixture.detectChanges();
    });

    it('should label the flag column "Attach/Import"', () => {
      expect(headerTexts()).toContain('Attach/Import');
    });

    it('should no longer label the flag column "Flag"', () => {
      expect(headerTexts()).not.toContain('Flag');
    });

    it('should render the Date, Infection and Infection type columns alongside it', () => {
      const texts = headerTexts();
      expect(texts).toContain('Date');
      expect(texts).toContain('Infection');
      expect(texts).toContain('Infection type');
    });

    it('should render four distinct columns', () => {
      expect(new Set(headerTexts()).size).toBe(4);
    });

    it('should keep Attach/Import as the last column', () => {
      const texts = headerTexts();
      expect(texts[texts.length - 1]).toBe('Attach/Import');
    });

    it('should render the flag value in the Attach/Import column', () => {
      const cells = Array.from(fixture.nativeElement.querySelectorAll('tbody td')).map((td) =>
        (td as HTMLElement).textContent.trim()
      );
      expect(cells[cells.length - 1]).toBe('A');
    });

    it('should render "A/I" in the Attach/Import column for an imported episode', () => {
      component.attachedEpisodes = [buildEpisode({ OID: 5 })];
      component.importedEpisodes = [buildEpisode({ OID: 5 })];
      component.ngOnInit();
      fixture.detectChanges();

      const cells = Array.from(fixture.nativeElement.querySelectorAll('tbody td')).map((td) =>
        (td as HTMLElement).textContent.trim()
      );
      expect(cells[cells.length - 1]).toBe('A/I');
    });
  });

  // LAYOUT – the modal body grew from 250px to 22rem so the grid is not clipped
  describe('LAYOUT', () => {
    it('should give the modal body a 22rem minimum height', () => {
      fixture.detectChanges();
      const body = fixture.nativeElement.querySelector('.modal-body') as HTMLElement;
      const rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize);

      expect(parseFloat(getComputedStyle(body).minHeight)).toBeCloseTo(22 * rootFontSize, 0);
    });

    it('should give the modal body a minimum height taller than the 250px grid', () => {
      fixture.detectChanges();
      const body = fixture.nativeElement.querySelector('.modal-body') as HTMLElement;

      expect(parseFloat(getComputedStyle(body).minHeight)).toBeGreaterThan(250);
    });
  });
});
