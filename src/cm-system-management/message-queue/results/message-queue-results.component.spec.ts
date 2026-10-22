import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TooltipDirective } from 'ngx-bootstrap/tooltip';
import { MessageQueueResultsComponent } from './message-queue-results.component';
import { MessageQueueMessage } from 'projects/cm-midas-api';

describe('MessageQueueResultsComponent', () => {
  let component: MessageQueueResultsComponent;
  let fixture: ComponentFixture<MessageQueueResultsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MessageQueueResultsComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(MessageQueueResultsComponent);
    component = fixture.componentInstance;
  });

  // INITIAL STATE
  it('should be created', () => {
    expect(component).toBeTruthy();
  });

  // INPUT DEFAULTS
  describe('input defaults', () => {
    it('should default mode to messages', () => {
      expect(component.mode()).toBe('messages');
    });

    it('should default results to null (no query run yet)', () => {
      expect(component.results()).toBeNull();
    });

    it('should default hasQueried to false', () => {
      expect(component.hasQueried()).toBeFalse();
    });

    it('should default isLoading to false', () => {
      expect(component.isLoading()).toBeFalse();
    });

    it('should default numberFound to 0', () => {
      expect(component.numberFound()).toBe(0);
    });

    it('should default overCap to false', () => {
      expect(component.overCap()).toBeFalse();
    });

    it('should default wrapText to false', () => {
      expect(component.wrapText()).toBeFalse();
    });

    it('should default backupLogs to an empty array', () => {
      expect(component.backupLogs()).toEqual([]);
    });

    it('should default backupFolder to an empty string', () => {
      expect(component.backupFolder()).toBe('');
    });

    it('should default checkedTypeLabels to an empty array', () => {
      expect(component.checkedTypeLabels()).toEqual([]);
    });
  });

  // numberReturned — computed() over the results input
  describe('numberReturned', () => {
    it('should return 0 when results is null', () => {
      fixture.componentRef.setInput('results', null);
      expect(component.numberReturned()).toBe(0);
    });

    it('should return 0 when results is an empty array', () => {
      fixture.componentRef.setInput('results', []);
      expect(component.numberReturned()).toBe(0);
    });

    it('should return the row count when results has rows', () => {
      const rows: MessageQueueMessage[] = [
        { Code: '1', Message: 'a', Queue: 'E', Date: '1/1/2026', Time: '10:00' },
        { Code: '2', Message: 'b', Queue: 'H', Date: '1/1/2026', Time: '10:01' },
      ];
      fixture.componentRef.setInput('results', rows);
      expect(component.numberReturned()).toBe(2);
    });
  });

  // displayedCount — grid row count, pinned to 500 once the search is over the cap
  describe('displayedCount', () => {
    it('should show the grid row count when not over the cap', () => {
      fixture.componentRef.setInput('results', [{ Code: '1', Message: 'a', Queue: 'E', Date: '1/1/2026', Time: '10:00' }]);
      fixture.componentRef.setInput('overCap', false);
      expect(component.displayedCount()).toBe(1);
    });

    it('should exclude date divider rows from the count', () => {
      fixture.componentRef.setInput('results', [
        { Code: '', Message: '---- 1/1/2026 ----', Queue: '', Date: '1/1/2026', Time: '' },
        { Code: '1', Message: 'a', Queue: 'E', Date: '1/1/2026', Time: '10:00' },
        { Code: '2', Message: 'b', Queue: '', Date: '1/1/2026', Time: '10:01' },
      ]);
      fixture.componentRef.setInput('overCap', false);
      expect(component.displayedCount()).toBe(2);
    });

    it('should show 500 when over the cap', () => {
      fixture.componentRef.setInput('results', [{ Code: '1', Message: 'a', Queue: 'E', Date: '1/1/2026', Time: '10:00' }]);
      fixture.componentRef.setInput('overCap', true);
      expect(component.displayedCount()).toBe(500);
    });
  });

  // typeLabel — queue code -> display chip label (D-12)
  describe('typeLabel', () => {
    it('should map E to Error', () => {
      expect(component.typeLabel('E')).toBe('Error');
    });

    it('should map H to High Priority', () => {
      expect(component.typeLabel('H')).toBe('High Priority');
    });

    it('should map L to Low Priority', () => {
      expect(component.typeLabel('L')).toBe('Low Priority');
    });

    it('should map I to Interface', () => {
      expect(component.typeLabel('I')).toBe('Interface');
    });

    it('should fall back to the raw code for an unmapped value', () => {
      expect(component.typeLabel('Z')).toBe('Z');
    });
  });

  // typeClass — display label -> chip colour modifier class
  describe('typeClass', () => {
    it('should map E to chip-error', () => {
      expect(component.typeClass('E')).toBe('chip-error');
    });

    it('should map H to chip-high-priority', () => {
      expect(component.typeClass('H')).toBe('chip-high-priority');
    });

    it('should map L to chip-low-priority', () => {
      expect(component.typeClass('L')).toBe('chip-low-priority');
    });

    it('should map I to chip-interface', () => {
      expect(component.typeClass('I')).toBe('chip-interface');
    });

    it('should map a raw Backup queue value to chip-backup', () => {
      expect(component.typeClass('Backup')).toBe('chip-backup');
    });

    it('should return an empty string for an unmapped value', () => {
      expect(component.typeClass('Z')).toBe('');
    });

    it('should return an empty string for an empty queue value', () => {
      expect(component.typeClass('')).toBe('');
    });
  });

  // Sort state — mirrored from p-table (onSort) to drive the header arrow icons
  describe('sort state', () => {
    const headerIcons = (): HTMLElement[] =>
      fixture.debugElement.queryAll(By.css('thead th i.si-sm')).map((de) => de.nativeElement as HTMLElement);

    beforeEach(() => {
      fixture.componentRef.setInput('results', []);
      fixture.detectChanges();
    });

    it('starts unsorted (no default sortField/sortOrder) so the server\'s date-grouped row order is preserved', () => {
      // Regression: a seeded sortField="Time" used to make the table auto-sort by Time alone on
      // load, ignoring Date — divider rows (blank Time) collated together and detached from their
      // matching date's messages, breaking the legacy grouping. See message-queue.component.ts.
      expect(component['sortField']()).toBeNull();
      expect(component['sortOrder']()).toBe(0);
    });

    it('should update sortField and sortOrder from onSort', () => {
      component['onSort']({ field: 'Message', order: -1 });
      expect(component['sortField']()).toBe('Message');
      expect(component['sortOrder']()).toBe(-1);
    });

    it('should render one float-end sort icon per column instead of p-sortIcon', () => {
      expect(headerIcons().length).toBe(3);
      headerIcons().forEach((icon) => expect(icon.classList).toContain('float-end'));
      expect(fixture.debugElement.query(By.css('p-sortIcon'))).toBeNull();
    });

    it('should show the ascending arrow on Time and the neutral arrow on the other columns initially', () => {
      const [type, time, message] = headerIcons();
      expect(type.classList).toContain('si-arrow-up-down');
      expect(time.classList).toContain('si-arrow-up');
      expect(message.classList).toContain('si-arrow-up-down');
    });

    it('should show the descending arrow on the sorted column after a descending sort', () => {
      component['onSort']({ field: 'Queue', order: -1 });
      fixture.detectChanges();
      const [type, time, message] = headerIcons();
      expect(type.classList).toContain('si-arrow-down');
      expect(type.classList).not.toContain('si-arrow-up-down');
      expect(time.classList).toContain('si-arrow-up-down');
      expect(message.classList).toContain('si-arrow-up-down');
    });

    it('should show the ascending arrow on Message after an ascending Message sort', () => {
      component['onSort']({ field: 'Message', order: 1 });
      fixture.detectChanges();
      const [, time, message] = headerIcons();
      expect(message.classList).toContain('si-arrow-up');
      expect(time.classList).toContain('si-arrow-up-down');
    });
  });

  // Row rendering — type chip, chip classes, Message tooltip
  describe('row rendering', () => {
    const rows: MessageQueueMessage[] = [
      { Code: '1', Message: 'error msg', Queue: 'E', Date: '1/1/2026', Time: '10:00' },
      { Code: '2', Message: 'high msg', Queue: 'H', Date: '1/1/2026', Time: '10:01' },
      { Code: '3', Message: 'low msg', Queue: 'L', Date: '1/1/2026', Time: '10:02' },
      { Code: '4', Message: 'iface msg', Queue: 'I', Date: '1/1/2026', Time: '10:03' },
      { Code: '5', Message: 'backup msg', Queue: 'Backup', Date: '1/1/2026', Time: '10:04' },
      { Code: '6', Message: 'no queue', Queue: '', Date: '1/1/2026', Time: '10:05' },
    ];

    const rowFor = (code: string) =>
      fixture.debugElement
        .queryAll(By.css('[data-testid="message-queue-row"]'))
        .find((r) => (r.nativeElement as HTMLElement).textContent.includes(rows.find((x) => x.Code === code).Message));

    const chipFor = (code: string): HTMLElement | null =>
      (rowFor(code)?.query(By.css('.chip'))?.nativeElement as HTMLElement) ?? null;

    const tooltipFor = (code: string): TooltipDirective =>
      rowFor(code).query(By.css('[data-testid="message-queue-row-message"]')).injector.get(TooltipDirective);

    beforeEach(() => {
      fixture.componentRef.setInput('results', rows);
      fixture.componentRef.setInput('hasQueried', true);
      fixture.detectChanges();
    });

    it('should render the Error chip with chip-error', () => {
      const chip = chipFor('1');
      expect(chip.textContent.trim()).toBe('Error');
      expect(chip.classList).toContain('chip-error');
    });

    it('should render the High Priority chip with chip-high-priority', () => {
      expect(chipFor('2').classList).toContain('chip-high-priority');
    });

    it('should render the Low Priority chip with chip-low-priority', () => {
      expect(chipFor('3').classList).toContain('chip-low-priority');
    });

    it('should render the Interface chip with chip-interface', () => {
      expect(chipFor('4').classList).toContain('chip-interface');
    });

    it('should render the Backup chip with chip-backup', () => {
      const chip = chipFor('5');
      expect(chip.textContent.trim()).toBe('Backup');
      expect(chip.classList).toContain('chip-backup');
    });

    it('should not render a chip when the queue value is empty', () => {
      expect(rowFor('6')).toBeTruthy();
      expect(chipFor('6')).toBeNull();
    });

    it('should attach the Message tooltip to body with the app-standard hover triggers', () => {
      const tooltip = tooltipFor('1');
      expect(tooltip.container).toBe('body');
      expect(tooltip.placement).toBe('top');
      expect(tooltip.adaptivePosition).toBeFalse();
      expect(tooltip.triggers).toBe('mouseenter:mouseleave');
    });

    it('should use the full message as tooltip text when wrapText is off', () => {
      expect(tooltipFor('1').tooltip).toBe('error msg');
    });

    it('should clear the tooltip text when wrapText is on', () => {
      fixture.componentRef.setInput('wrapText', true);
      fixture.detectChanges();
      expect(tooltipFor('1').tooltip).toBe('');
    });
  });

  // Row click — highlights the row and notifies the parent
  describe('onRowClick', () => {
    it('should remember the clicked row and emit rowClick', () => {
      const row: MessageQueueMessage = { Code: '1', Message: 'a', Queue: 'E', Date: '1/1/2026', Time: '10:00' };
      const emitted: MessageQueueMessage[] = [];
      component.rowClick.subscribe((m) => emitted.push(m));

      component.onRowClick(row);

      expect(component['selectedRow']()).toBe(row);
      expect(emitted).toEqual([row]);
    });
  });

  // Empty-state rows — non-interactive, carry no-hover-row
  describe('empty-state rows', () => {
    it('should mark the messages empty-state row with no-hover-row', () => {
      fixture.componentRef.setInput('results', []);
      fixture.detectChanges();
      const empty = fixture.debugElement.query(By.css('[data-testid="message-queue-empty-prequery"]'));
      expect((empty.nativeElement as HTMLElement).closest('tr').classList).toContain('no-hover-row');
    });

    it('should mark the backup-log empty-state row with no-hover-row', () => {
      fixture.componentRef.setInput('mode', 'backupLogs');
      fixture.componentRef.setInput('backupLogs', []);
      fixture.detectChanges();
      const table = fixture.debugElement.query(By.css('[data-testid="message-queue-backup-table"]'));
      expect((table.query(By.css('tbody tr')).nativeElement as HTMLElement).classList).toContain('no-hover-row');
    });
  });

  // Over-cap warning banner
  describe('over-cap banner', () => {
    const banner = (): HTMLElement =>
      (fixture.nativeElement as HTMLElement).querySelector('[data-testid="message-queue-cap-banner"]');

    it('should show the refine-search warning when overCap is true', () => {
      fixture.componentRef.setInput('overCap', true);
      fixture.componentRef.setInput('numberFound', 1084);
      fixture.detectChanges();

      expect(banner().textContent.trim()).toBe(
        'Your search returned more than 500 messages. Please refine your search to narrow the results.'
      );
    });

    it('should not include the matched message count in the warning', () => {
      fixture.componentRef.setInput('overCap', true);
      fixture.componentRef.setInput('numberFound', 1084);
      fixture.detectChanges();

      expect(banner().textContent).not.toContain('1084');
    });

    it('should hide the warning when overCap is false', () => {
      fixture.componentRef.setInput('overCap', false);
      fixture.detectChanges();

      expect(banner()).toBeNull();
    });
  });
});
