import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageQueueResultsComponent } from './message-queue-results.component';
import { MessageQueueMessage } from 'src/cm-services/system-manager/message-queue.service';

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
});
