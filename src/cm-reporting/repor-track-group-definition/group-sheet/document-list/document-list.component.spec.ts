/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { CoreService } from 'projects/cm-midas-api/api/core.service';
import { ReporTrackGroupItem } from 'projects/cm-midas-api/model/reporTrackGroupItem';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DocumentListComponent } from './document-list.component';

describe('DocumentListComponent', () => {
  let component: DocumentListComponent;
  let fixture: ComponentFixture<DocumentListComponent>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;

  const rows: ReporTrackGroupItem[] = [
    { GroupName: 'Alpha', ReportName: 'Doc One', ReportOID: 11 },
    { GroupName: 'Alpha', ReportName: 'Doc Two', ReportOID: 12 },
  ];

  /** Set `rows()` through the input signal and flush. */
  const setRows = (value: ReporTrackGroupItem[]) => {
    fixture.componentRef.setInput('rows', value);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    mockToastService = jasmine.createSpyObj('ToastNotificationService', [
      'successToast',
      'ErrorToast',
      'genericToast',
    ]);

    await TestBed.configureTestingModule({
      // cm-dictionary pulls DictionaryService -> CoreService -> HttpClient through CmCoreModule.
      imports: [DocumentListComponent, HttpClientTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: CoreService, useValue: { dictionaryLookup: () => of({}) } },
        { provide: DictionaryService, useValue: {} },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DocumentListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create with the legacy default caption', () => {
    expect(component).toBeTruthy();
    expect(component.title()).toBe('ReporTrack Documents/Reports');
  });

  describe('hasRows', () => {
    it('should be false with no rows', () => {
      expect(component.hasRows()).toBeFalse();
    });

    it('should be true once rows are supplied', () => {
      setRows(rows);
      expect(component.hasRows()).toBeTrue();
    });
  });

  describe('onDocumentSelected', () => {
    it('should ignore a null pick', () => {
      component.documentCtrl.setValue(null);
      const emitted = spyOn(component.rowsChanged, 'emit');
      component.onDocumentSelected();
      expect(emitted).not.toHaveBeenCalled();
    });

    it('should ignore a term with no resolved OID — legacy stamps ReportOID on every Items row', () => {
      component.documentCtrl.setValue({ OID: 0, Name: 'Unresolved', Code: '' });
      const emitted = spyOn(component.rowsChanged, 'emit');
      component.onDocumentSelected();
      expect(emitted).not.toHaveBeenCalled();
    });

    it('should ignore a term with no Name', () => {
      component.documentCtrl.setValue({ OID: 99, Name: '', Code: '' });
      const emitted = spyOn(component.rowsChanged, 'emit');
      component.onDocumentSelected();
      expect(emitted).not.toHaveBeenCalled();
    });

    it('should append the picked row, stamp the function code, and clear the lookup', () => {
      setRows(rows);
      fixture.componentRef.setInput('functionCode', 'RE');
      fixture.detectChanges();
      const emitted = spyOn(component.rowsChanged, 'emit');

      component.documentCtrl.setValue({ OID: 13, Name: 'Doc Three', Code: '' });
      component.onDocumentSelected();

      expect(emitted).toHaveBeenCalled();
      const next = emitted.calls.mostRecent().args[0] as ReporTrackGroupItem[];
      // CF-016 — the emitted collection must carry every pre-existing row, not a fixed-size template.
      expect(next.length).toBe(3);
      expect(next[2]).toEqual(
        jasmine.objectContaining({ ReportName: 'Doc Three', ReportOID: 13, FunctionCode: 'RE' })
      );
      // `cm-dictionary`'s CVA normalizes a null write into its empty term
      // (`dictionary.component.ts:129-134`), so assert "no term selected", not literal null.
      expect(Number((component.documentCtrl.value as { OID?: number })?.OID ?? 0)).toBe(0);
    });

    it('should not mutate the incoming rows array', () => {
      setRows(rows);
      spyOn(component.rowsChanged, 'emit');
      component.documentCtrl.setValue({ OID: 13, Name: 'Doc Three', Code: '' });
      component.onDocumentSelected();
      expect(rows.length).toBe(2);
    });

    it('should refuse a duplicate OID with a warning toast and clear the lookup', () => {
      setRows(rows);
      const emitted = spyOn(component.rowsChanged, 'emit');

      component.documentCtrl.setValue({ OID: 12, Name: 'Doc Two', Code: '' });
      component.onDocumentSelected();

      expect(emitted).not.toHaveBeenCalled();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Doc Two is already in the group.',
        undefined,
        'warning'
      );
      // `cm-dictionary`'s CVA normalizes a null write into its empty term
      // (`dictionary.component.ts:129-134`), so assert "no term selected", not literal null.
      expect(Number((component.documentCtrl.value as { OID?: number })?.OID ?? 0)).toBe(0);
    });
  });

  describe('removeRow / onRowMenu', () => {
    it('should emit the collection without the removed row', () => {
      setRows(rows);
      const emitted = spyOn(component.rowsChanged, 'emit');
      component.removeRow(rows[0]);
      expect(emitted).toHaveBeenCalledWith([rows[1]]);
    });

    it('should remove on the "remove" menu key', () => {
      setRows(rows);
      const emitted = spyOn(component.rowsChanged, 'emit');
      component.onRowMenu({ detail: 'remove' }, rows[1]);
      expect(emitted).toHaveBeenCalledWith([rows[0]]);
    });

    it('should ignore an unrecognised menu key', () => {
      setRows(rows);
      const emitted = spyOn(component.rowsChanged, 'emit');
      component.onRowMenu({ detail: 'somethingElse' }, rows[1]);
      expect(emitted).not.toHaveBeenCalled();
    });

    it('should ignore an event with no detail', () => {
      setRows(rows);
      const emitted = spyOn(component.rowsChanged, 'emit');
      component.onRowMenu({}, rows[1]);
      expect(emitted).not.toHaveBeenCalled();
    });
  });

  describe('menu portalling', () => {
    /** Build a detached quick-menu host with a contextual-menu child, as the template renders. */
    const buildHost = () => {
      const host = document.createElement('sympl-quick-menu');
      const menu = document.createElement('sympl-contextual-menu');
      host.appendChild(menu);
      document.body.appendChild(host);
      return { host, menu, event: { target: menu } as unknown as Event };
    };

    it('should move the menu to document.body on open and back on close', () => {
      const { host, menu, event } = buildHost();

      component.portalMenu(event);
      expect(menu.parentElement).toBe(document.body);

      component.unportalMenu(event);
      expect(menu.parentElement).toBe(host);

      host.remove();
    });

    it('should return a portalled menu to its host on destroy so it does not leak onto body', () => {
      const { host, menu, event } = buildHost();
      component.portalMenu(event);

      // Cleanup now runs off DestroyRef.onDestroy rather than an ngOnDestroy hook.
      fixture.destroy();

      expect(menu.parentElement).toBe(host);
      host.remove();
    });

    it('should be a no-op on close when nothing was portalled', () => {
      const { host, menu, event } = buildHost();
      component.unportalMenu(event);
      expect(menu.parentElement).toBe(host);
      host.remove();
    });

    it('should return a previously portalled menu to its own host before adopting a new one', () => {
      const first = buildHost();
      const second = buildHost();

      component.portalMenu(first.event);
      expect(first.menu.parentElement).toBe(document.body);

      // Opening a second row's menu without closing the first must not orphan the first menu on body.
      component.portalMenu(second.event);
      expect(first.menu.parentElement).toBe(first.host);
      expect(second.menu.parentElement).toBe(document.body);

      first.host.remove();
      second.host.remove();
    });

    it('should be a no-op when the event target has no sympl-quick-menu ancestor', () => {
      const stray = document.createElement('div');
      document.body.appendChild(stray);
      const event = { target: stray } as unknown as Event;

      expect(() => component.portalMenu(event)).not.toThrow();
      expect(stray.parentElement).toBe(document.body);

      stray.remove();
    });

    it('should be a no-op when the quick-menu host has no contextual-menu child', () => {
      const host = document.createElement('sympl-quick-menu');
      document.body.appendChild(host);
      const event = { target: host } as unknown as Event;

      expect(() => component.portalMenu(event)).not.toThrow();
      expect(host.children.length).toBe(0);

      host.remove();
    });
  });
});
