import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  TransactionDetailPanelComponent,
  TransactionViewMode,
  TransactionNumberSearch,
} from './transaction-detail-panel.component';
import { InterfaceTransactionDetail } from 'src/cm-services/system-management/interface-status.service';
import { InterfaceTreeRow } from '../models/interface-status.model';

describe('TransactionDetailPanelComponent', () => {
  let component: TransactionDetailPanelComponent;
  let fixture: ComponentFixture<TransactionDetailPanelComponent>;

  const mockTransaction: InterfaceTransactionDetail = {
    Code: 'TXN123',
    Namespace: 'DEV',
    Node: 'ADT',
    PatientName: 'Doe, John',
    UniversalID: 'U123456',
    AccountNumber: 'A789',
    FacilityName: 'Main Hospital',
    EncounterType: 'Inpatient',
    Location: 'ICU',
    DateProcessed: '1/15/2024',
    TimeProcessed: '14:30',
    IsHL7: true,
    Problems: ['Error: Missing PID segment'],
    ProblemsExist: true,
    RawData: ['MSH|^~\\&|SENDING|...', 'PID|||U123456||Doe^John||...'],
    RawDataSeparated: ['MSH|^~\\&|SENDING|...', '', 'PID|||U123456||Doe^John||...'],
  };

  const mockTreeRow: InterfaceTreeRow = {
    kind: 'txn',
    key: 'i-0-d-0-t-0',
    text: 'Transaction 123',
    node: 'ADT',
    txnCode: 'TXN123',
    iconColor: 'green',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TransactionDetailPanelComponent, CommonModule],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(TransactionDetailPanelComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize with null detail signal', () => {
      expect(component['detailSignal']()).toBeNull();
    });

    it('should initialize with null transaction row signal', () => {
      expect(component['transactionRowSignal']()).toBeNull();
    });

    it('should initialize with empty transaction number', () => {
      expect(component['transactionNumberSignal']()).toBe('');
    });

    it('should initialize with empty transaction date', () => {
      expect(component['transactionDateSignal']()).toBe('');
    });

    it('should initialize with empty transaction time', () => {
      expect(component['transactionTimeSignal']()).toBe('');
    });

    it('should initialize view mode as raw', () => {
      expect(component.viewMode()).toBe('raw');
    });

    it('should initialize highlight inputs as empty', () => {
      expect(component.highlightFrom()).toBe('');
      expect(component.highlightTo()).toBe('');
    });

    it('should initialize loading as false', () => {
      expect(component.loading).toBe(false);
    });

    it('should have constant labels', () => {
      expect(component.segmentedToggleLabel).toBe('Display separate HL7 segments');
      expect(component.numberSearchHint).toBe('Click on Universal ID or Acct. Number for a new search on that ID');
      expect(component.highlightRangeError).toBe('Start position cannot be greater than End position');
    });
  });

  describe('COMPUTED SIGNALS', () => {
    describe('title', () => {
      it('should return default when no transaction number', () => {
        expect(component.title()).toBe('Interface Transaction');
      });

      it('should include transaction number when present', () => {
        component.transactionNumber = '123';
        expect(component.title()).toBe('Transaction 123');
      });
    });

    describe('subtitle', () => {
      it('should return empty when no date or time', () => {
        expect(component.subtitle()).toBe('');
      });

      it('should return date only when time is missing', () => {
        component.transactionDate = '1/15/2024';
        expect(component.subtitle()).toBe('1/15/2024');
      });

      it('should return time only when date is missing', () => {
        component.transactionTime = '14:30';
        expect(component.subtitle()).toBe('14:30');
      });

      it('should return date and time when both present', () => {
        component.transactionDate = '1/15/2024';
        component.transactionTime = '14:30';
        expect(component.subtitle()).toBe('1/15/2024 14:30');
      });
    });

    describe('isActuallyHL7', () => {
      it('should return false when no transaction', () => {
        expect(component['isActuallyHL7']()).toBe(false);
      });

      it('should return true when IsHL7 flag is true', () => {
        component.detail = { ...mockTransaction, IsHL7: true };
        expect(component['isActuallyHL7']()).toBe(true);
      });

      it('should return true when RawData starts with MSH even if IsHL7 is false', () => {
        component.detail = { ...mockTransaction, IsHL7: false, RawData: ['MSH|test'] };
        expect(component['isActuallyHL7']()).toBe(true);
      });

      it('should return false for non-HL7 transaction', () => {
        component.detail = { ...mockTransaction, IsHL7: false, RawData: ['<xml>test</xml>'] };
        expect(component['isActuallyHL7']()).toBe(false);
      });

      it('should handle whitespace before MSH', () => {
        component.detail = { ...mockTransaction, IsHL7: false, RawData: ['  MSH|test'] };
        expect(component['isActuallyHL7']()).toBe(true);
      });
    });

    describe('canToggleSegments', () => {
      it('should return false for non-HL7 transaction', () => {
        component.detail = { ...mockTransaction, IsHL7: false, RawData: ['<xml>test</xml>'] };
        expect(component.canToggleSegments()).toBe(false);
      });

      it('should return true for HL7 transaction', () => {
        component.detail = mockTransaction;
        expect(component.canToggleSegments()).toBe(true);
      });
    });

    describe('messageText', () => {
      it('should return empty string when no transaction', () => {
        expect(component.messageText()).toBe('');
      });

      it('should join RawDataSeparated with blank lines in segmented mode for HL7', () => {
        component.detail = mockTransaction;
        component.viewMode.set('segmented');
        const expected = mockTransaction.RawDataSeparated.join('\n\n');
        expect(component.messageText()).toBe(expected);
      });

      it('should concatenate RawData without separator in raw mode', () => {
        component.detail = mockTransaction;
        component.viewMode.set('raw');
        const expected = mockTransaction.RawData.join('').replace(/\r/g, '');
        expect(component.messageText()).toBe(expected);
      });

      it('should use RawData failsafe in segmented mode when IsHL7 is false but starts with MSH', () => {
        const txn = { ...mockTransaction, IsHL7: false, RawData: ['MSH|test'], RawDataSeparated: [] };
        component.detail = txn;
        component.viewMode.set('segmented');
        expect(component.messageText()).toBe('MSH|test');
      });

      it('should strip carriage returns in raw mode', () => {
        component.detail = { ...mockTransaction, RawData: ['test\rdata\r'] };
        component.viewMode.set('raw');
        expect(component.messageText()).toBe('testdata');
      });
    });

    describe('problemsText', () => {
      it('should return empty string when no transaction', () => {
        expect(component.problemsText()).toBe('');
      });

      it('should join problems with newlines', () => {
        component.detail = mockTransaction;
        expect(component.problemsText()).toBe('Error: Missing PID segment');
      });

      it('should handle multiple problems', () => {
        component.detail = { ...mockTransaction, Problems: ['Error 1', 'Error 2', 'Error 3'] };
        expect(component.problemsText()).toBe('Error 1\nError 2\nError 3');
      });

      it('should return empty string for transaction with no problems', () => {
        component.detail = { ...mockTransaction, Problems: [] };
        expect(component.problemsText()).toBe('');
      });
    });

    describe('showHighlightControls', () => {
      it('should always return true', () => {
        expect(component.showHighlightControls()).toBe(true);
      });
    });

    describe('highlightRangeInvalid', () => {
      it('should return false when both inputs are empty', () => {
        component.highlightFrom.set('');
        component.highlightTo.set('');
        expect(component.highlightRangeInvalid()).toBe(false);
      });

      it('should return false when only From is set', () => {
        component.highlightFrom.set('10');
        component.highlightTo.set('');
        expect(component.highlightRangeInvalid()).toBe(false);
      });

      it('should return false when only To is set', () => {
        component.highlightFrom.set('');
        component.highlightTo.set('20');
        expect(component.highlightRangeInvalid()).toBe(false);
      });

      it('should return false when From < To', () => {
        component.highlightFrom.set('5');
        component.highlightTo.set('10');
        expect(component.highlightRangeInvalid()).toBe(false);
      });

      it('should return false when From = To', () => {
        component.highlightFrom.set('10');
        component.highlightTo.set('10');
        expect(component.highlightRangeInvalid()).toBe(false);
      });

      it('should return true when From > To', () => {
        component.highlightFrom.set('20');
        component.highlightTo.set('10');
        expect(component.highlightRangeInvalid()).toBe(true);
      });
    });

    describe('showNumberSearchHint', () => {
      it('should return false when no transaction', () => {
        expect(component.showNumberSearchHint()).toBe(false);
      });

      it('should return true when UniversalID is in message', () => {
        component.detail = mockTransaction;
        component.viewMode.set('raw'); // Ensure message text is computed
        expect(component.showNumberSearchHint()).toBe(true);
      });

      it('should return true when AccountNumber is in message', () => {
        component.detail = mockTransaction;
        component.viewMode.set('raw');
        expect(component.showNumberSearchHint()).toBe(true);
      });

      it('should return false when neither number is in message', () => {
        const txn = {
          ...mockTransaction,
          UniversalID: 'NOTFOUND',
          AccountNumber: 'ALSONOTFOUND',
          RawData: ['MSH|test'],
        };
        component.detail = txn;
        expect(component.showNumberSearchHint()).toBe(false);
      });
    });

    describe('displayRange', () => {
      it('should initialize as empty string', () => {
        expect(component.displayRange()).toBe('');
      });
    });
  });

  describe('@Input setters', () => {
    describe('transactionRow', () => {
      it('should set transaction row signal', () => {
        component.transactionRow = mockTreeRow;
        expect(component['transactionRowSignal']()).toEqual(mockTreeRow);
      });

      it('should get transaction row from signal', () => {
        component.transactionRow = mockTreeRow;
        expect(component.transactionRow).toEqual(mockTreeRow);
      });

      it('should handle null value', () => {
        component.transactionRow = null;
        expect(component['transactionRowSignal']()).toBeNull();
      });
    });

    describe('transactionNumber', () => {
      it('should set transaction number signal', () => {
        component.transactionNumber = '123';
        expect(component['transactionNumberSignal']()).toBe('123');
      });

      it('should handle empty string', () => {
        component.transactionNumber = '';
        expect(component['transactionNumberSignal']()).toBe('');
      });
    });

    describe('transactionDate', () => {
      it('should set transaction date signal', () => {
        component.transactionDate = '1/15/2024';
        expect(component['transactionDateSignal']()).toBe('1/15/2024');
      });

      it('should handle empty string', () => {
        component.transactionDate = '';
        expect(component['transactionDateSignal']()).toBe('');
      });
    });

    describe('transactionTime', () => {
      it('should set transaction time signal', () => {
        component.transactionTime = '14:30';
        expect(component['transactionTimeSignal']()).toBe('14:30');
      });

      it('should handle empty string', () => {
        component.transactionTime = '';
        expect(component['transactionTimeSignal']()).toBe('');
      });
    });

    describe('detail', () => {
      it('should set detail signal', () => {
        component.detail = mockTransaction;
        expect(component['detailSignal']()).toEqual(mockTransaction);
      });

      it('should get detail from signal', () => {
        component.detail = mockTransaction;
        expect(component.detail).toEqual(mockTransaction);
      });

      it('should reset view mode to segmented for HL7 transaction', () => {
        component.viewMode.set('raw');
        component.detail = mockTransaction;
        expect(component.viewMode()).toBe('segmented');
      });

      it('should reset view mode to raw for non-HL7 transaction', () => {
        component.viewMode.set('segmented');
        component.detail = { ...mockTransaction, IsHL7: false, RawData: ['<xml>test</xml>'] };
        expect(component.viewMode()).toBe('raw');
      });

      it('should clear highlight range on new transaction', () => {
        component.highlightFrom.set('10');
        component.highlightTo.set('20');
        component.detail = mockTransaction;
        expect(component.highlightFrom()).toBe('');
        expect(component.highlightTo()).toBe('');
      });

      it('should handle null value', () => {
        component.detail = mockTransaction;
        component.detail = null;
        expect(component['detailSignal']()).toBeNull();
      });

      it('should detect HL7 from MSH prefix when IsHL7 is false', () => {
        component.detail = { ...mockTransaction, IsHL7: false, RawData: ['MSH|test'] };
        expect(component.viewMode()).toBe('segmented');
      });
    });

    describe('loading', () => {
      it('should accept loading input', () => {
        component.loading = true;
        expect(component.loading).toBe(true);
      });
    });
  });

  describe('@Output events', () => {
    describe('closed', () => {
      it('should emit on close()', () => {
        spyOn(component.closed, 'emit');
        component.close();
        expect(component.closed.emit).toHaveBeenCalled();
      });
    });

    describe('numberSearch', () => {
      it('should emit search request with value and node', () => {
        component.detail = mockTransaction;
        spyOn(component.numberSearch, 'emit');

        component.searchOnNumber('U123456');

        expect(component.numberSearch.emit).toHaveBeenCalledWith({
          value: 'U123456',
          node: 'ADT',
        });
      });

      it('should not emit when value is not in message', () => {
        component.detail = { ...mockTransaction, RawData: ['MSH|test'] };
        spyOn(component.numberSearch, 'emit');

        component.searchOnNumber('NOTFOUND');

        expect(component.numberSearch.emit).not.toHaveBeenCalled();
      });

      it('should trim value before searching', () => {
        component.detail = mockTransaction;
        spyOn(component.numberSearch, 'emit');

        component.searchOnNumber('  U123456  ');

        expect(component.numberSearch.emit).toHaveBeenCalledWith({
          value: 'U123456',
          node: 'ADT',
        });
      });

      it('should not emit when value is empty after trim', () => {
        component.detail = mockTransaction;
        spyOn(component.numberSearch, 'emit');

        component.searchOnNumber('   ');

        expect(component.numberSearch.emit).not.toHaveBeenCalled();
      });

      it('should handle null value', () => {
        component.detail = mockTransaction;
        spyOn(component.numberSearch, 'emit');

        component.searchOnNumber(null);

        expect(component.numberSearch.emit).not.toHaveBeenCalled();
      });
    });
  });

  describe('PUBLIC METHODS', () => {
    describe('setViewMode', () => {
      it('should set view mode to raw', () => {
        component.viewMode.set('segmented');
        component.setViewMode('raw');
        expect(component.viewMode()).toBe('raw');
      });

      it('should set view mode to segmented', () => {
        component.viewMode.set('raw');
        component.setViewMode('segmented');
        expect(component.viewMode()).toBe('segmented');
      });

      it('should not change view mode when same as current', () => {
        component.viewMode.set('raw');
        spyOn(component.viewMode, 'set');
        component.setViewMode('raw');
        expect(component.viewMode.set).not.toHaveBeenCalled();
      });

      it('should call applyHighlight after mode change', (done) => {
        spyOn<any>(component, 'applyHighlight');
        component.viewMode.set('raw');
        component.setViewMode('segmented');

        setTimeout(() => {
          expect(component['applyHighlight']).toHaveBeenCalled();
          done();
        }, 10);
      });
    });

    describe('onHighlightFromInput', () => {
      it('should set highlightFrom from event', () => {
        const event = { target: { value: '123' } } as any;
        component.onHighlightFromInput(event);
        expect(component.highlightFrom()).toBe('123');
      });

      it('should call applyHighlight', () => {
        spyOn<any>(component, 'applyHighlight');
        const event = { target: { value: '10' } } as any;
        component.onHighlightFromInput(event);
        expect(component['applyHighlight']).toHaveBeenCalled();
      });

      it('should strip non-numeric characters', () => {
        const event = { target: { value: 'abc123def' } } as any;
        component.onHighlightFromInput(event);
        expect(component.highlightFrom()).toBe('123');
      });

      it('should limit to 5 characters', () => {
        const event = { target: { value: '123456789' } } as any;
        component.onHighlightFromInput(event);
        expect(component.highlightFrom()).toBe('12345');
      });
    });

    describe('onHighlightToInput', () => {
      it('should set highlightTo from event', () => {
        const event = { target: { value: '456' } } as any;
        component.onHighlightToInput(event);
        expect(component.highlightTo()).toBe('456');
      });

      it('should call applyHighlight', () => {
        spyOn<any>(component, 'applyHighlight');
        const event = { target: { value: '20' } } as any;
        component.onHighlightToInput(event);
        expect(component['applyHighlight']).toHaveBeenCalled();
      });
    });

    describe('applyHighlight', () => {
      it('should not apply highlight when messageBox is undefined', () => {
        component['messageBox'] = undefined;
        // Should not throw
        component.applyHighlight();
      });

      it('should not apply highlight when both positions are empty', () => {
        const mockElement = {
          value: 'test text',
          focus: jasmine.createSpy('focus'),
          setSelectionRange: jasmine.createSpy('setSelectionRange'),
        };
        component['messageBox'] = { nativeElement: mockElement } as any;

        component.highlightFrom.set('');
        component.highlightTo.set('');
        component.applyHighlight();

        expect(mockElement.setSelectionRange).not.toHaveBeenCalled();
      });

      it('should not apply highlight when range is invalid', () => {
        const mockElement = {
          value: 'test text',
          focus: jasmine.createSpy('focus'),
          setSelectionRange: jasmine.createSpy('setSelectionRange'),
        };
        component['messageBox'] = { nativeElement: mockElement } as any;

        component.highlightFrom.set('20');
        component.highlightTo.set('10');
        component.applyHighlight();

        expect(mockElement.setSelectionRange).not.toHaveBeenCalled();
      });

      it('should highlight single character when only From is set', () => {
        const mockElement = {
          value: 'test text',
          focus: jasmine.createSpy('focus'),
          setSelectionRange: jasmine.createSpy('setSelectionRange'),
        };
        component['messageBox'] = { nativeElement: mockElement } as any;

        component.highlightFrom.set('3'); // 1-based position 3 = 0-based index 2
        component.highlightTo.set('');
        component.applyHighlight();

        expect(mockElement.setSelectionRange).toHaveBeenCalledWith(2, 3);
      });

      it('should highlight single character when only To is set', () => {
        const mockElement = {
          value: 'test text',
          focus: jasmine.createSpy('focus'),
          setSelectionRange: jasmine.createSpy('setSelectionRange'),
        };
        component['messageBox'] = { nativeElement: mockElement } as any;

        component.highlightFrom.set('');
        component.highlightTo.set('5');
        component.applyHighlight();

        expect(mockElement.setSelectionRange).toHaveBeenCalledWith(4, 5);
      });

      it('should highlight range when both positions are set', () => {
        const mockElement = {
          value: 'test text',
          focus: jasmine.createSpy('focus'),
          setSelectionRange: jasmine.createSpy('setSelectionRange'),
        };
        component['messageBox'] = { nativeElement: mockElement } as any;

        component.highlightFrom.set('2');
        component.highlightTo.set('5');
        component.applyHighlight();

        // From 2 to 5 (inclusive, 1-based) = indices 1 to 5 (0-based) = length 4
        expect(mockElement.setSelectionRange).toHaveBeenCalledWith(1, 5);
      });

      it('should clamp start position to 0', () => {
        const mockElement = {
          value: 'test',
          focus: jasmine.createSpy('focus'),
          setSelectionRange: jasmine.createSpy('setSelectionRange'),
        };
        component['messageBox'] = { nativeElement: mockElement } as any;

        component.highlightFrom.set('0'); // Invalid (0 is not a 1-based position)
        component.applyHighlight();

        // parsePosition returns null for 0, so this won't call setSelectionRange
        expect(mockElement.setSelectionRange).not.toHaveBeenCalled();
      });

      it('should clamp end position to text length', () => {
        const mockElement = {
          value: 'test',
          focus: jasmine.createSpy('focus'),
          setSelectionRange: jasmine.createSpy('setSelectionRange'),
        };
        component['messageBox'] = { nativeElement: mockElement } as any;

        component.highlightFrom.set('1');
        component.highlightTo.set('1000');
        component.applyHighlight();

        // Should clamp to text length (4)
        expect(mockElement.setSelectionRange).toHaveBeenCalledWith(0, 4);
      });

      it('should call updateDisplayRange', () => {
        const mockElement = {
          value: 'test text',
          focus: jasmine.createSpy('focus'),
          setSelectionRange: jasmine.createSpy('setSelectionRange'),
        };
        component['messageBox'] = { nativeElement: mockElement } as any;
        spyOn(component, 'updateDisplayRange');

        component.highlightFrom.set('1');
        component.highlightTo.set('3');
        component.applyHighlight();

        expect(component.updateDisplayRange).toHaveBeenCalled();
      });
    });

    describe('updateDisplayRange', () => {
      it('should set empty string when messageBox is undefined', () => {
        component['messageBox'] = undefined;
        component.updateDisplayRange();
        expect(component.displayRange()).toBe('');
      });

      it('should set empty string when no selection', () => {
        const mockElement = { selectionStart: 0, selectionEnd: 0 };
        component['messageBox'] = { nativeElement: mockElement } as any;
        component.updateDisplayRange();
        expect(component.displayRange()).toBe('');
      });

      it('should show single character position', () => {
        const mockElement = { selectionStart: 5, selectionEnd: 6 };
        component['messageBox'] = { nativeElement: mockElement } as any;
        component.updateDisplayRange();
        expect(component.displayRange()).toBe('Selected character is in position 6');
      });

      it('should show range for multiple characters', () => {
        const mockElement = { selectionStart: 5, selectionEnd: 10 };
        component['messageBox'] = { nativeElement: mockElement } as any;
        component.updateDisplayRange();
        expect(component.displayRange()).toBe('Selected range from 6 to 10');
      });

      it('should handle null selectionStart', () => {
        const mockElement = { selectionStart: null, selectionEnd: null };
        component['messageBox'] = { nativeElement: mockElement } as any;
        component.updateDisplayRange();
        expect(component.displayRange()).toBe('');
      });
    });

    describe('statusColor', () => {
      it('should return unprocessed when no transaction row', () => {
        component.transactionRow = null;
        expect(component.statusColor()).toBe('unprocessed');
      });

      it('should return unprocessed when iconColor is blank', () => {
        component.transactionRow = { ...mockTreeRow, iconColor: 'blank' };
        expect(component.statusColor()).toBe('unprocessed');
      });

      it('should return unprocessed when iconColor is empty string', () => {
        component.transactionRow = { ...mockTreeRow, iconColor: '' };
        expect(component.statusColor()).toBe('unprocessed');
      });

      it('should return green for success', () => {
        component.transactionRow = { ...mockTreeRow, iconColor: 'green' };
        expect(component.statusColor()).toBe('green');
      });

      it('should return yellow for problems', () => {
        component.transactionRow = { ...mockTreeRow, iconColor: 'yellow' };
        expect(component.statusColor()).toBe('yellow');
      });

      it('should return red for rejected', () => {
        component.transactionRow = { ...mockTreeRow, iconColor: 'red' };
        expect(component.statusColor()).toBe('red');
      });

      it('should return blue for re-queued', () => {
        component.transactionRow = { ...mockTreeRow, iconColor: 'blue' };
        expect(component.statusColor()).toBe('blue');
      });
    });

    describe('statusLabel', () => {
      it('should return Success for green', () => {
        component.transactionRow = { ...mockTreeRow, iconColor: 'green' };
        expect(component.statusLabel()).toBe('Success');
      });

      it('should return Problem for yellow', () => {
        component.transactionRow = { ...mockTreeRow, iconColor: 'yellow' };
        expect(component.statusLabel()).toBe('Problem');
      });

      it('should return Rejected for red', () => {
        component.transactionRow = { ...mockTreeRow, iconColor: 'red' };
        expect(component.statusLabel()).toBe('Rejected');
      });

      it('should return Re-queued for blue', () => {
        component.transactionRow = { ...mockTreeRow, iconColor: 'blue' };
        expect(component.statusLabel()).toBe('Re-queued');
      });

      it('should return Unprocessed for blank/empty', () => {
        component.transactionRow = { ...mockTreeRow, iconColor: '' };
        expect(component.statusLabel()).toBe('Unprocessed');
      });

      it('should return Unknown for unrecognized color', () => {
        component.transactionRow = { ...mockTreeRow, iconColor: 'purple' };
        expect(component.statusLabel()).toBe('Unknown');
      });
    });

    describe('copyTransaction', () => {
      beforeEach(() => {
        spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
        spyOn(console, 'log');
        spyOn(console, 'error');
      });

      it('should not copy when no transaction text', () => {
        component.detail = null;
        component.copyTransaction();
        expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
      });

      it('should copy raw text without line breaks in raw mode', () => {
        component.detail = mockTransaction;
        component.viewMode.set('raw');
        component.copyTransaction();

        const expected = mockTransaction.RawData.join('').replace(/\r/g, '').replace(/\n/g, '');
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expected);
      });

      it('should copy segmented text with line breaks in segmented mode', () => {
        component.detail = mockTransaction;
        component.viewMode.set('segmented');
        component.copyTransaction();

        const expected = mockTransaction.RawDataSeparated.join('\n\n');
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expected);
      });

      it('should log success message', (done) => {
        component.detail = mockTransaction;
        component.copyTransaction();

        setTimeout(() => {
          expect(console.log).toHaveBeenCalledWith('Transaction copied to clipboard');
          done();
        }, 10);
      });

      it('should log error on clipboard failure', (done) => {
        (navigator.clipboard.writeText as jasmine.Spy).and.returnValue(Promise.reject('Clipboard error'));
        component.detail = mockTransaction;
        component.copyTransaction();

        setTimeout(() => {
          expect(console.error).toHaveBeenCalledWith('Failed to copy transaction:', 'Clipboard error');
          done();
        }, 10);
      });
    });

    describe('isNumberSearchable', () => {
      beforeEach(() => {
        component.detail = mockTransaction;
      });

      it('should return false for null value', () => {
        expect(component.isNumberSearchable(null)).toBe(false);
      });

      it('should return false for undefined value', () => {
        expect(component.isNumberSearchable(undefined)).toBe(false);
      });

      it('should return false for empty string', () => {
        expect(component.isNumberSearchable('')).toBe(false);
      });

      it('should return false for whitespace-only string', () => {
        expect(component.isNumberSearchable('   ')).toBe(false);
      });

      it('should return true when value is in message', () => {
        expect(component.isNumberSearchable('U123456')).toBe(true);
      });

      it('should return false when value is not in message', () => {
        expect(component.isNumberSearchable('NOTFOUND')).toBe(false);
      });

      it('should trim value before checking', () => {
        expect(component.isNumberSearchable('  U123456  ')).toBe(true);
      });
    });
  });

  describe('PRIVATE METHODS', () => {
    describe('readPositionInput', () => {
      it('should return cleaned numeric value', () => {
        const event = { target: { value: '123' } } as any;
        const result = component['readPositionInput'](event);
        expect(result).toBe('123');
      });

      it('should strip non-numeric characters', () => {
        const input = { value: 'a1b2c3' };
        const event = { target: input } as any;
        const result = component['readPositionInput'](event);
        expect(result).toBe('123');
        expect(input.value).toBe('123');
      });

      it('should limit to 5 characters', () => {
        const input = { value: '123456789' };
        const event = { target: input } as any;
        const result = component['readPositionInput'](event);
        expect(result).toBe('12345');
        expect(input.value).toBe('12345');
      });

      it('should handle null event', () => {
        const result = component['readPositionInput'](null as any);
        expect(result).toBe('');
      });

      it('should handle event with null target', () => {
        const event = { target: null } as any;
        const result = component['readPositionInput'](event);
        expect(result).toBe('');
      });

      it('should not modify input when already clean', () => {
        const input = { value: '123' };
        const event = { target: input } as any;
        const originalValue = input.value;
        component['readPositionInput'](event);
        expect(input.value).toBe(originalValue);
      });
    });

    describe('parsePosition', () => {
      it('should return null for empty string', () => {
        expect(component['parsePosition']('')).toBeNull();
      });

      it('should return null for zero', () => {
        expect(component['parsePosition']('0')).toBeNull();
      });

      it('should return parsed number for valid input', () => {
        expect(component['parsePosition']('123')).toBe(123);
      });

      it('should truncate decimals', () => {
        expect(component['parsePosition']('123.456')).toBe(123);
      });

      it('should return null for non-numeric input', () => {
        expect(component['parsePosition']('abc')).toBeNull();
      });

      it('should return null for negative numbers', () => {
        expect(component['parsePosition']('-5')).toBeNull();
      });

      it('should handle large numbers', () => {
        expect(component['parsePosition']('99999')).toBe(99999);
      });

      it('should return null for Infinity', () => {
        expect(component['parsePosition']('Infinity')).toBeNull();
      });
    });
  });
});
