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
});
