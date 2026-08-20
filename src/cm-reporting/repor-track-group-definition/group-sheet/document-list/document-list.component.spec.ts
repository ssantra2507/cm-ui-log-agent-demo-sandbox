/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { Subject } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm } from 'projects/cm-midas-api';
import { ReporTrackGroupItem } from 'projects/cm-midas-api/model/reporTrackGroupItem';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DocumentListComponent } from './document-list.component';

describe('DocumentListComponent', () => {
  let component: DocumentListComponent;
  let fixture: ComponentFixture<DocumentListComponent>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  /**
   * DocumentListComponent imports CmCoreModule, which provides the real BsModalService through
   * ModalModule.forRoot() in the component's own injector — this beats the TestBed root injector, so
   * the spy must go on the instance the component actually holds, after createComponent.
   */
  let showSpy: jasmine.Spy;

  const rows: ReporTrackGroupItem[] = [
    { GroupName: 'Alpha', ReportName: 'Doc One', ReportOID: 11 },
    { GroupName: 'Alpha', ReportName: 'Doc Two', ReportOID: 12 },
  ];

  /** Set `rows()` through the input signal and flush. */
  const setRows = (value: ReporTrackGroupItem[]) => {
    fixture.componentRef.setInput('rows', value);
    fixture.detectChanges();
  };

  /**
   * Configure showSpy to return a modal ref with the given selectedData, then return a trigger
   * function that fires onHide (simulating the user closing the modal).
   */
  const makeRef = (selectedData: DictTerm[] = []): (() => void) => {
    const onHide = new Subject<void>();
    showSpy.and.returnValue({ content: { selectedData }, onHide: onHide.asObservable() } as any);
    return () => onHide.next();
  };

  beforeEach(async () => {
    mockToastService = jasmine.createSpyObj('ToastNotificationService', [
      'successToast',
      'ErrorToast',
      'genericToast',
    ]);

    await TestBed.configureTestingModule({
      // HttpClientTestingModule satisfies CmCoreModule's transitive HttpClient dependency.
      imports: [DocumentListComponent, HttpClientTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [{ provide: ToastNotificationService, useValue: mockToastService }],
    }).compileComponents();

    fixture = TestBed.createComponent(DocumentListComponent);
    component = fixture.componentInstance;
    showSpy = spyOn((component as unknown as { modalService: BsModalService }).modalService, 'show');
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

  describe('openDocumentLookup', () => {
    it('should not open a modal when dictionary is empty (default)', () => {
      component.openDocumentLookup();
      expect(showSpy).not.toHaveBeenCalled();
    });

    it('should not open a modal when dictionary is not a recognised DictionaryEnum key', () => {
      fixture.componentRef.setInput('dictionary', 'NotAValidKey');
      component.openDocumentLookup();
      expect(showSpy).not.toHaveBeenCalled();
    });

    it('should open the dictionary lookup modal in multi-select mode', () => {
      fixture.componentRef.setInput('dictionary', 'CareManagementDocuments');
      makeRef([]);
      component.openDocumentLookup();
      expect(showSpy).toHaveBeenCalled();
      const opts = showSpy.calls.mostRecent().args[1] as any;
      expect(opts.initialState.selectionMode).toBe('multiple');
    });

    it('should not emit rowsChanged when the modal closes with no selection', () => {
      fixture.componentRef.setInput('dictionary', 'CareManagementDocuments');
      const trigger = makeRef([]);
      const emitted = spyOn(component.rowsChanged, 'emit');
      component.openDocumentLookup();
      trigger();
      expect(emitted).not.toHaveBeenCalled();
    });

    it('should emit rowsChanged with the new row appended to existing rows', () => {
      setRows(rows);
      fixture.componentRef.setInput('dictionary', 'CareManagementDocuments');
      const term = { OID: 13, Name: 'Doc Three', Code: '' } as DictTerm;
      const trigger = makeRef([term]);
      const emitted = spyOn(component.rowsChanged, 'emit');
      component.openDocumentLookup();
      trigger();
      expect(emitted).toHaveBeenCalled();
      const next = emitted.calls.mostRecent().args[0] as ReporTrackGroupItem[];
      // CF-016 — the emitted collection must carry every pre-existing row.
      expect(next.length).toBe(3);
      expect(next[2]).toEqual(jasmine.objectContaining({ ReportName: 'Doc Three', ReportOID: 13 }));
    });

    it('should stamp the current functionCode onto each new row', () => {
      fixture.componentRef.setInput('dictionary', 'CareManagementDocuments');
      fixture.componentRef.setInput('functionCode', 'RE');
      const term = { OID: 20, Name: 'Doc Four', Code: '' } as DictTerm;
      const trigger = makeRef([term]);
      const emitted = spyOn(component.rowsChanged, 'emit');
      component.openDocumentLookup();
      trigger();
      const next = emitted.calls.mostRecent().args[0] as ReporTrackGroupItem[];
      expect(next[0].FunctionCode).toBe('RE' as any);
    });

    it('should not mutate the incoming rows array', () => {
      setRows(rows);
      fixture.componentRef.setInput('dictionary', 'CareManagementDocuments');
      const term = { OID: 13, Name: 'Doc Three', Code: '' } as DictTerm;
      const trigger = makeRef([term]);
      spyOn(component.rowsChanged, 'emit');
      component.openDocumentLookup();
      trigger();
      expect(rows.length).toBe(2);
    });

    it('should toast a warning and not emit when all selected items are duplicates', () => {
      setRows(rows);
      fixture.componentRef.setInput('dictionary', 'CareManagementDocuments');
      const dup = { OID: 12, Name: 'Doc Two', Code: '' } as DictTerm;
      const trigger = makeRef([dup]);
      const emitted = spyOn(component.rowsChanged, 'emit');
      component.openDocumentLookup();
      trigger();
      expect(emitted).not.toHaveBeenCalled();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Doc Two already in the group.',
        undefined,
        'warning'
      );
    });

    it('should add new items and toast only for duplicates when the selection is mixed', () => {
      setRows(rows);
      fixture.componentRef.setInput('dictionary', 'CareManagementDocuments');
      const newTerm = { OID: 13, Name: 'Doc Three', Code: '' } as DictTerm;
      const dupTerm = { OID: 11, Name: 'Doc One', Code: '' } as DictTerm;
      const trigger = makeRef([newTerm, dupTerm]);
      const emitted = spyOn(component.rowsChanged, 'emit');
      component.openDocumentLookup();
      trigger();
      expect(emitted).toHaveBeenCalled();
      const next = emitted.calls.mostRecent().args[0] as ReporTrackGroupItem[];
      expect(next.length).toBe(3);
      expect(next.some((r) => r.ReportOID === 13)).toBeTrue();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Doc One already in the group.',
        undefined,
        'warning'
      );
    });

    it('should skip a selected term with no Name', () => {
      fixture.componentRef.setInput('dictionary', 'CareManagementDocuments');
      const noName = { OID: 99, Name: '', Code: '' } as DictTerm;
      const trigger = makeRef([noName]);
      const emitted = spyOn(component.rowsChanged, 'emit');
      component.openDocumentLookup();
      trigger();
      expect(emitted).not.toHaveBeenCalled();
    });

    it('should skip a selected term with a zero OID', () => {
      fixture.componentRef.setInput('dictionary', 'CareManagementDocuments');
      const noOid = { OID: 0, Name: 'No OID Doc', Code: '' } as DictTerm;
      const trigger = makeRef([noOid]);
      const emitted = spyOn(component.rowsChanged, 'emit');
      component.openDocumentLookup();
      trigger();
      expect(emitted).not.toHaveBeenCalled();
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
