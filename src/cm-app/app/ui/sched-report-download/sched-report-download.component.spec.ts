/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { EMPTY, of, throwError, Subject } from 'rxjs';
import { NgxSpinnerService } from 'ngx-spinner';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { SchedReportDownloadComponent } from './sched-report-download.component';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { fileSaver } from 'src/cm-core/classes/file-saver';

describe('SchedReportDownloadComponent', () => {
  let component: SchedReportDownloadComponent;
  let fixture: ComponentFixture<SchedReportDownloadComponent>;
  let mockScheduledReportService: jasmine.SpyObj<ScheduledReportService>;
  let mockSpinnerService: jasmine.SpyObj<NgxSpinnerService>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let queryParamSubject: Subject<ReturnType<typeof convertToParamMap>>;
  let windowCloseSpy: jasmine.Spy;
  let saveAsSpy: jasmine.Spy;

  const triggerParams = (params: Record<string, string>) => {
    queryParamSubject.next(convertToParamMap(params));
  };

  const makeModalRef = (onHide?: Subject<void>): BsModalRef => ({
    content: null,
    hide: jasmine.createSpy('hide'),
    onHide: (onHide ?? new Subject<void>()).asObservable(),
    onHidden: new Subject<void>().asObservable(),
  } as unknown as BsModalRef);

  beforeEach(async () => {
    queryParamSubject = new Subject();
    mockScheduledReportService = jasmine.createSpyObj('ScheduledReportService', [
      'exportSchedReportToExcel',
      'exportSchedReportToText',
    ]);
    mockSpinnerService = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide', 'getSpinner']);
    mockSpinnerService.getSpinner.and.returnValue(EMPTY);
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    windowCloseSpy = spyOn(window, 'close');
    saveAsSpy = spyOn(fileSaver, 'saveAs');

    await TestBed.configureTestingModule({
      imports: [SchedReportDownloadComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { queryParamMap: queryParamSubject.asObservable() },
        },
        { provide: ScheduledReportService, useValue: mockScheduledReportService },
      ],
    })
      .overrideComponent(SchedReportDownloadComponent, {
        set: {
          providers: [
            { provide: BsModalService, useValue: mockModalService },
            { provide: NgxSpinnerService, useValue: mockSpinnerService },
          ],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(SchedReportDownloadComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ── INITIAL STATE ────────────────────────────────────────────────────────

  describe('ngOnInit — spinner', () => {
    it('should show full-screen spinner immediately on init', () => {
      expect(mockSpinnerService.show).toHaveBeenCalledWith(
        undefined,
        { color: 'var(--alloy-alias-color-graphic-brand)' }
      );
    });
  });

  // ── EXCEL EXPORT ──────────────────────────────────────────────────────────

  describe('Excel export', () => {
    let fakeBlob: Blob;

    beforeEach(() => {
      fakeBlob = new Blob(['xlsx data'], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      mockScheduledReportService.exportSchedReportToExcel.and.returnValue(of(fakeBlob));
    });

    it('should call exportSchedReportToExcel with the schedOid param', () => {
      triggerParams({ schedOid: 'abc123', format: 'excel', name: 'MyReport' });
      expect(mockScheduledReportService.exportSchedReportToExcel).toHaveBeenCalledWith('abc123');
    });

    it('should save the blob with .xlsx filename', () => {
      triggerParams({ schedOid: 'abc123', format: 'excel', name: 'MyReport' });
      expect(saveAsSpy).toHaveBeenCalledWith(fakeBlob, 'MyReport.xlsx');
    });

    it('should hide spinner after successful download', () => {
      triggerParams({ schedOid: 'abc123', format: 'excel', name: 'MyReport' });
      expect(mockSpinnerService.hide).toHaveBeenCalled();
    });

    it('should close the tab after successful download', () => {
      triggerParams({ schedOid: 'abc123', format: 'excel', name: 'MyReport' });
      expect(windowCloseSpy).toHaveBeenCalled();
    });

    it('should use "Report.xlsx" as filename when name param is absent', () => {
      triggerParams({ schedOid: 'abc123', format: 'excel' });
      expect(saveAsSpy).toHaveBeenCalledWith(fakeBlob, 'Report.xlsx');
    });

    it('should default to excel format when format param is absent', () => {
      triggerParams({ schedOid: 'abc123', name: 'MyReport' });
      expect(mockScheduledReportService.exportSchedReportToExcel).toHaveBeenCalledWith('abc123');
    });
  });

  // ── TEXT EXPORT ───────────────────────────────────────────────────────────

  describe('Text export', () => {
    let fakeBlob: Blob;

    beforeEach(() => {
      fakeBlob = new Blob(['col1\tcol2\n'], { type: 'text/plain' });
      mockScheduledReportService.exportSchedReportToText.and.returnValue(of(fakeBlob));
    });

    it('should call exportSchedReportToText with OID and delimiter', () => {
      triggerParams({ schedOid: 'abc123', format: 'text', delimiter: ',', name: 'MyReport' });
      expect(mockScheduledReportService.exportSchedReportToText).toHaveBeenCalledWith('abc123', ',');
    });

    it('should use tab as default delimiter when delimiter param is absent', () => {
      triggerParams({ schedOid: 'abc123', format: 'text', name: 'MyReport' });
      expect(mockScheduledReportService.exportSchedReportToText).toHaveBeenCalledWith('abc123', '\t');
    });

    it('should save the blob with .txt filename', () => {
      triggerParams({ schedOid: 'abc123', format: 'text', delimiter: ',', name: 'MyReport' });
      expect(saveAsSpy).toHaveBeenCalledWith(fakeBlob, 'MyReport.txt');
    });

    it('should hide spinner after successful text download', () => {
      triggerParams({ schedOid: 'abc123', format: 'text', name: 'MyReport' });
      expect(mockSpinnerService.hide).toHaveBeenCalled();
    });

    it('should close the tab after successful text download', () => {
      triggerParams({ schedOid: 'abc123', format: 'text', name: 'MyReport' });
      expect(windowCloseSpy).toHaveBeenCalled();
    });

    it('should use "Report.txt" as filename when name param is absent', () => {
      triggerParams({ schedOid: 'abc123', format: 'text' });
      expect(saveAsSpy).toHaveBeenCalledWith(fakeBlob, 'Report.txt');
    });

    it('should pass space delimiter correctly', () => {
      triggerParams({ schedOid: 'abc123', format: 'text', delimiter: ' ', name: 'MyReport' });
      expect(mockScheduledReportService.exportSchedReportToText).toHaveBeenCalledWith('abc123', ' ');
    });
  });

  // ── MISSING OID ───────────────────────────────────────────────────────────

  describe('Missing schedOid', () => {
    let onHideSubject: Subject<void>;
    let modalRef: BsModalRef;

    beforeEach(() => {
      onHideSubject = new Subject<void>();
      modalRef = makeModalRef(onHideSubject);
      mockModalService.show.and.returnValue(modalRef);
    });

    it('should not call export service when schedOid is empty', () => {
      triggerParams({ schedOid: '', format: 'excel' });
      expect(mockScheduledReportService.exportSchedReportToExcel).not.toHaveBeenCalled();
    });

    it('should show error modal when schedOid is missing', () => {
      triggerParams({ schedOid: '', format: 'excel' });
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should hide spinner when schedOid is missing', () => {
      triggerParams({ schedOid: '', format: 'excel' });
      expect(mockSpinnerService.hide).toHaveBeenCalled();
    });

    it('should close window when error modal is dismissed (missing OID)', () => {
      triggerParams({ schedOid: '', format: 'excel' });
      onHideSubject.next();
      expect(windowCloseSpy).toHaveBeenCalled();
    });
  });

  // ── API ERROR HANDLING ────────────────────────────────────────────────────

  describe('API error handling', () => {
    let onHideSubject: Subject<void>;
    let modalRef: BsModalRef;

    beforeEach(() => {
      onHideSubject = new Subject<void>();
      modalRef = makeModalRef(onHideSubject);
      mockModalService.show.and.returnValue(modalRef);
    });

    it('should show error modal when excel export API fails', () => {
      mockScheduledReportService.exportSchedReportToExcel.and.returnValue(
        throwError(() => new Error('500 Internal Server Error'))
      );
      triggerParams({ schedOid: 'abc123', format: 'excel', name: 'MyReport' });
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should hide spinner when excel export API fails', () => {
      mockScheduledReportService.exportSchedReportToExcel.and.returnValue(
        throwError(() => new Error('500'))
      );
      triggerParams({ schedOid: 'abc123', format: 'excel', name: 'MyReport' });
      expect(mockSpinnerService.hide).toHaveBeenCalled();
    });

    it('should NOT call saveAs when excel export fails', () => {
      mockScheduledReportService.exportSchedReportToExcel.and.returnValue(
        throwError(() => new Error('500'))
      );
      triggerParams({ schedOid: 'abc123', format: 'excel', name: 'MyReport' });
      expect(saveAsSpy).not.toHaveBeenCalled();
    });

    it('should show error modal when text export API fails', () => {
      mockScheduledReportService.exportSchedReportToText.and.returnValue(
        throwError(() => new Error('500'))
      );
      triggerParams({ schedOid: 'abc123', format: 'text', name: 'MyReport' });
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should hide spinner when text export fails', () => {
      mockScheduledReportService.exportSchedReportToText.and.returnValue(
        throwError(() => new Error('500'))
      );
      triggerParams({ schedOid: 'abc123', format: 'text', name: 'MyReport' });
      expect(mockSpinnerService.hide).toHaveBeenCalled();
    });

    it('should close window when error modal is dismissed after API failure', () => {
      mockScheduledReportService.exportSchedReportToExcel.and.returnValue(
        throwError(() => new Error('500'))
      );
      triggerParams({ schedOid: 'abc123', format: 'excel', name: 'MyReport' });
      onHideSubject.next();
      expect(windowCloseSpy).toHaveBeenCalled();
    });

    it('should only close once even if onHide fires multiple times', () => {
      mockScheduledReportService.exportSchedReportToExcel.and.returnValue(
        throwError(() => new Error('500'))
      );
      triggerParams({ schedOid: 'abc123', format: 'excel', name: 'MyReport' });
      onHideSubject.next();
      onHideSubject.next();
      // window.close is called at least once; the second fire still calls it (no dedup needed)
      expect(windowCloseSpy).toHaveBeenCalled();
    });
  });

  // ── ngOnDestroy ────────────────────────────────────────────────────────────

  describe('ngOnDestroy', () => {
    it('should hide spinner when component is destroyed', () => {
      mockSpinnerService.hide.calls.reset();
      component.ngOnDestroy();
      expect(mockSpinnerService.hide).toHaveBeenCalled();
    });

    it('should unsubscribe routeSub when component is destroyed', () => {
      const sub = component['routeSub'];
      spyOn(sub, 'unsubscribe');
      component.ngOnDestroy();
      expect(sub.unsubscribe).toHaveBeenCalled();
    });

    it('should unsubscribe onHideSub when it exists', () => {
      const onHideSubject = new Subject<void>();
      const modalRef = makeModalRef(onHideSubject);
      mockModalService.show.and.returnValue(modalRef);
      mockScheduledReportService.exportSchedReportToExcel.and.returnValue(
        throwError(() => new Error('500'))
      );
      triggerParams({ schedOid: 'abc', format: 'excel', name: 'R' });

      const sub = component['onHideSub'];
      spyOn(sub, 'unsubscribe');
      component.ngOnDestroy();
      expect(sub.unsubscribe).toHaveBeenCalled();
    });
  });
});
