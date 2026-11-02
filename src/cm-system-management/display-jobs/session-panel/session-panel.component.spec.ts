import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { DisplayJobsUserRow, DisplayJobsUserStatus } from '../display-jobs.model';
import { SessionPanelComponent } from './session-panel.component';
import { SessionPanelTestIds } from './session-panel.testids';

/**
 * Session detail panel (D-6, D-7, D-10, D-14) — presentational only: every action is an `@Output`, so the
 * modals, POSTs and toasts stay with the tab that owns the selection.
 *
 * Two things carry real risk and are covered deliberately:
 *   - the `@if (session)` guard — the panel must render NOTHING for a null selection;
 *   - the `canOpenUserDefinition` gate (CF-026), whose predicate was inverted in an earlier build,
 *     rendering the link exactly when the capability was absent.
 */
describe('SessionPanelComponent', () => {
  let component: SessionPanelComponent;
  let fixture: ComponentFixture<SessionPanelComponent>;

  const sessionFixture = (overrides: Partial<DisplayJobsUserRow> = {}): DisplayJobsUserRow => ({
    IPAddress: '10.0.0.1',
    IdleTime: 12,
    IdleTimeDisplay: '12 min',
    LoginTime: '08:15',
    Namespace: 'MIDAS',
    PID: '1344',
    Server: 'SRV01',
    SessionID: 7,
    UserCode: 'NAWSEC',
    UserName: 'Security, Nate',
    UserOID: 42,
    Workstation: 'WS01',
    pidNumber: 1344,
    status: DisplayJobsUserStatus.active,
    ...overrides,
  });

  /** Resolves an element by its documented test id, so the spec breaks if an id is renamed. */
  const byTestId = (id: string) => fixture.debugElement.query(By.css(`[data-testid="${id}"]`));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SessionPanelComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SessionPanelComponent);
    component = fixture.componentInstance;
  });

  // ---------------------------------------------------------------------------------------------
  // INITIAL STATE
  // ---------------------------------------------------------------------------------------------

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    // Verifies the defaults. `session` defaulting to null is what keeps the panel closed until a row is
    // picked; `canOpenUserDefinition` defaulting to false is the CF-026-safe default.
    it('should default its inputs', () => {
      expect(component.session).toBeNull();
      expect(component.canOpenUserDefinition).toBeFalse();
      expect(component.isBusy).toBeFalse();
    });

    // Verifies all five outputs exist — the parent wires every action through them.
    it('should expose every action output', () => {
      expect(component.closePanel).toBeTruthy();
      expect(component.openUserDefinition).toBeTruthy();
      expect(component.messageUser).toBeTruthy();
      expect(component.messageAllUsers).toBeTruthy();
      expect(component.terminateSession).toBeTruthy();
    });

    // Verifies the test-id map is the shared constant, not an inline literal — a rename must break both
    // the component and its page object at compile time rather than drift silently.
    it('should expose the shared test-id constants', () => {
      expect(component['testIds']).toBe(SessionPanelTestIds);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // TEMPLATE — the session guard
  // ---------------------------------------------------------------------------------------------

  describe('TEMPLATE — @if (session) guard', () => {
    // Verifies nothing renders without a selection.
    it('should render nothing when no session is selected', () => {
      component.session = null;
      fixture.detectChanges();

      expect(byTestId(SessionPanelTestIds.panel)).toBeNull();
      expect(fixture.debugElement.query(By.css('aside.session-panel'))).toBeNull();
    });

    // Verifies the panel appears once a session is supplied.
    it('should render the panel when a session is selected', () => {
      component.session = sessionFixture();
      fixture.detectChanges();

      expect(byTestId(SessionPanelTestIds.panel)).toBeTruthy();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // TEMPLATE — field rendering and the `|| '—'` fallbacks
  // ---------------------------------------------------------------------------------------------

  describe('TEMPLATE — session detail', () => {
    // Verifies each detail field renders its server value under legacy's own labels — Namespace is
    // labelled "Area", kept so both clients read the same.
    it('should render every detail field from the session', () => {
      component.session = sessionFixture();
      fixture.detectChanges();

      const text = fixture.nativeElement.textContent;
      expect(text).toContain('Security, Nate');
      expect(text).toContain('7');
      expect(text).toContain('08:15');
      expect(text).toContain('10.0.0.1');
      expect(text).toContain('MIDAS');
      expect(text).toContain('1344');
      expect(text).toContain('WS01');
      expect(text).toContain('SRV01');
      expect(text).toContain('Area');
    });

    // Verifies the login-time em-dash fallback, both arms. D-10: legacy returns LoginTime and renders it
    // nowhere, so this panel is the first place a blank value would be visible.
    it('should render the login time when present', () => {
      component.session = sessionFixture({ LoginTime: '09:30' });
      fixture.detectChanges();

      expect(byTestId(SessionPanelTestIds.loginTime).nativeElement.textContent.trim()).toBe('09:30');
    });

    it('should fall back to an em dash for a blank login time', () => {
      component.session = sessionFixture({ LoginTime: '' });
      fixture.detectChanges();

      expect(byTestId(SessionPanelTestIds.loginTime).nativeElement.textContent.trim()).toBe('—');
    });

    // Verifies the remaining `|| '—'` fallbacks all fire on a sparse session, so an empty panel reads as
    // "no value" rather than as blank space.
    it('should fall back to em dashes for every blank optional field', () => {
      component.session = sessionFixture({
        IPAddress: '',
        IdleTimeDisplay: '',
        LoginTime: '',
        Namespace: '',
        PID: '',
        Server: '',
        Workstation: '',
      });
      fixture.detectChanges();

      const values = fixture.debugElement
        .queryAll(By.css('.session-panel__value'))
        .map((element) => element.nativeElement.textContent.trim());

      // SessionID is numeric and always present; every other value cell should be the em dash.
      expect(values.filter((value) => value === '—').length).toBeGreaterThanOrEqual(6);
    });

    // Verifies the idle-time string is rendered verbatim from the server, never re-derived client-side.
    it('should render the server idle-time string verbatim', () => {
      component.session = sessionFixture({ IdleTimeDisplay: '3 hrs 12 min' });
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('.session-panel__idle-time')).nativeElement.textContent.trim()).toBe(
        '3 hrs 12 min'
      );
    });
  });

  // ---------------------------------------------------------------------------------------------
  // TEMPLATE — the CF-026 permission gate
  // ---------------------------------------------------------------------------------------------

  describe('TEMPLATE — canOpenUserDefinition gate (CF-026)', () => {
    // Verifies the link renders when the capability IS held. The predicate was inverted in an earlier
    // build, so both arms are asserted explicitly rather than just the happy one.
    it('should render the Open User Definition link when the capability is held', () => {
      component.session = sessionFixture();
      component.canOpenUserDefinition = true;
      fixture.detectChanges();

      expect(byTestId(SessionPanelTestIds.userDefinition)).toBeTruthy();
    });

    // Verifies the link is HIDDEN, not disabled, when the capability is absent — a permanently disabled
    // link advertises a capability that is not there.
    it('should hide the Open User Definition link when the capability is absent', () => {
      component.session = sessionFixture();
      component.canOpenUserDefinition = false;
      fixture.detectChanges();

      expect(byTestId(SessionPanelTestIds.userDefinition)).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // TEMPLATE INTERACTIONS — every action emits, with the right payload
  // ---------------------------------------------------------------------------------------------

  describe('TEMPLATE INTERACTIONS', () => {
    let session: DisplayJobsUserRow;

    beforeEach(() => {
      session = sessionFixture();
      component.session = session;
      component.canOpenUserDefinition = true;
      fixture.detectChanges();
    });

    // Verifies the close icon emits closePanel.
    it('should emit closePanel when the close icon is clicked', () => {
      const spy = jasmine.createSpy('closePanel');
      component.closePanel.subscribe(spy);

      byTestId(SessionPanelTestIds.close).nativeElement.click();

      expect(spy).toHaveBeenCalledTimes(1);
    });

    // Verifies openUserDefinition carries the selected row — the parent needs UserOID to navigate.
    it('should emit openUserDefinition with the selected session', () => {
      const spy = jasmine.createSpy('openUserDefinition');
      component.openUserDefinition.subscribe(spy);

      byTestId(SessionPanelTestIds.userDefinition).nativeElement.click();

      expect(spy).toHaveBeenCalledOnceWith(session);
    });

    // Verifies the single-user message scope carries the row (D-7).
    it('should emit messageUser with the selected session', () => {
      const spy = jasmine.createSpy('messageUser');
      component.messageUser.subscribe(spy);

      byTestId(SessionPanelTestIds.messageUser).nativeElement.click();

      expect(spy).toHaveBeenCalledOnceWith(session);
    });

    // Verifies the all-users scope carries NO payload — that difference in signature is the scope
    // distinction D-7 puts the two buttons side by side to make visible.
    it('should emit messageAllUsers with no payload', () => {
      const spy = jasmine.createSpy('messageAllUsers');
      component.messageAllUsers.subscribe(spy);

      byTestId(SessionPanelTestIds.messageAll).nativeElement.click();

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy).toHaveBeenCalledWith(undefined);
    });

    // Verifies the destructive action carries the row.
    it('should emit terminateSession with the selected session', () => {
      const spy = jasmine.createSpy('terminateSession');
      component.terminateSession.subscribe(spy);

      byTestId(SessionPanelTestIds.terminate).nativeElement.click();

      expect(spy).toHaveBeenCalledOnceWith(session);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // TEMPLATE — the isBusy disable, which is what stops a double terminate
  // ---------------------------------------------------------------------------------------------

  describe('TEMPLATE — isBusy', () => {
    // Verifies every action button binds `disabled` from `isBusy`. This is the guard that stops a session
    // being terminated twice while the first POST is still in flight.
    it('should disable every action while busy', () => {
      component.session = sessionFixture();
      component.canOpenUserDefinition = true;
      component.isBusy = true;
      fixture.detectChanges();

      for (const id of [
        SessionPanelTestIds.userDefinition,
        SessionPanelTestIds.messageUser,
        SessionPanelTestIds.messageAll,
        SessionPanelTestIds.terminate,
      ]) {
        expect(byTestId(id).properties['disabled']).toBeTrue();
      }
    });

    // Verifies the opposite arm — actions are enabled when idle.
    it('should enable every action when not busy', () => {
      component.session = sessionFixture();
      component.canOpenUserDefinition = true;
      component.isBusy = false;
      fixture.detectChanges();

      for (const id of [
        SessionPanelTestIds.userDefinition,
        SessionPanelTestIds.messageUser,
        SessionPanelTestIds.messageAll,
        SessionPanelTestIds.terminate,
      ]) {
        expect(byTestId(id).properties['disabled']).toBeFalse();
      }
    });
  });
});
