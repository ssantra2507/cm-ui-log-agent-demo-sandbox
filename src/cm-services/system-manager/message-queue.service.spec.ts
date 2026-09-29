import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { MessageQueueService, MessageQueueTypeSelection } from './message-queue.service';

describe('MessageQueueService', () => {
  let service: MessageQueueService;
  let httpMock: HttpTestingController;
  let environmentServiceMock: { Config: { ApiUrl: string } | undefined };

  const allFalse: MessageQueueTypeSelection = {
    error: false,
    highPriority: false,
    lowPriority: false,
    interfaceType: false,
    backup: false,
  };

  beforeEach(() => {
    environmentServiceMock = { Config: { ApiUrl: 'https://api.test' } };

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [MessageQueueService, { provide: EnvironmentService, useValue: environmentServiceMock }],
    });
    service = TestBed.inject(MessageQueueService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  // INITIAL STATE
  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // BUILD QUEUES STRING — queue-code mapping (D-2: Backup -> 'H', matching legacy MsgQueueExam.vb:810)
  describe('buildQueuesString', () => {
    it('should return an empty string when no type is checked', () => {
      expect(service.buildQueuesString(allFalse)).toBe('');
    });

    it('should map error to E', () => {
      expect(service.buildQueuesString({ ...allFalse, error: true })).toBe('E');
    });

    it('should map highPriority to H', () => {
      expect(service.buildQueuesString({ ...allFalse, highPriority: true })).toBe('H');
    });

    it('should map lowPriority to L', () => {
      expect(service.buildQueuesString({ ...allFalse, lowPriority: true })).toBe('L');
    });

    it('should map interfaceType to I', () => {
      expect(service.buildQueuesString({ ...allFalse, interfaceType: true })).toBe('I');
    });

    it('should map backup to H, not the prototype value B (D-2 — highest-risk divergence)', () => {
      expect(service.buildQueuesString({ ...allFalse, backup: true })).toBe('H');
    });

    it('should de-duplicate H when both highPriority and backup are checked', () => {
      expect(service.buildQueuesString({ ...allFalse, highPriority: true, backup: true })).toBe('H');
    });

    it('should comma-join multiple distinct codes', () => {
      const result = service.buildQueuesString({ ...allFalse, error: true, lowPriority: true, interfaceType: true });
      expect(result.split(',').sort()).toEqual(['E', 'I', 'L']);
    });
  });

  // ANY TYPE CHECKED — legacy btnDisplay.Enabled gate (MsgQueueExam.vb:508, :754)
  describe('anyTypeChecked', () => {
    it('should return false when no type is checked', () => {
      expect(service.anyTypeChecked(allFalse)).toBeFalse();
    });

    it('should return true when at least one type is checked', () => {
      expect(service.anyTypeChecked({ ...allFalse, error: true })).toBeTrue();
    });
  });

  // GET MESSAGES — Namespace always forced to 'ALL' (D-9)
  describe('getMessages', () => {
    it('should POST to api/MessageQueue/messages with Namespace forced to ALL', () => {
      service
        .getMessages({
          Queues: 'E',
          Contains: true,
          ContainsText: 'x',
          WordWrap: false,
          StartDate: '1/1/2026',
          EndDate: '1/1/2026',
          Variables: [],
        })
        .subscribe();

      const req = httpMock.expectOne('https://api.test/api/MessageQueue/messages');
      expect(req.request.method).toBe('POST');
      expect(req.request.body.Namespace).toBe('ALL');
      req.flush({ Messages: [], NumberFound: 0, NumberReturned: 0 });
    });

    it('should pass through the rest of the request body unchanged', () => {
      service
        .getMessages({
          Queues: 'H',
          Contains: false,
          ContainsText: 'BACKUP',
          WordWrap: true,
          StartDate: '1/2/2026',
          EndDate: '1/3/2026',
          Variables: ['abc'],
        })
        .subscribe();

      const req = httpMock.expectOne('https://api.test/api/MessageQueue/messages');
      expect(req.request.body).toEqual({
        Queues: 'H',
        Contains: false,
        ContainsText: 'BACKUP',
        WordWrap: true,
        StartDate: '1/2/2026',
        EndDate: '1/3/2026',
        Variables: ['abc'],
        Namespace: 'ALL',
      });
      req.flush({ Messages: [], NumberFound: 0, NumberReturned: 0 });
    });
  });

  // GET BACKUP LOGS — legacy btnBkupLog_Click (MsgQueueExam.vb:707)
  describe('getBackupLogs', () => {
    it('should GET from api/MessageQueue/backuplogs', () => {
      service.getBackupLogs().subscribe();

      const req = httpMock.expectOne('https://api.test/api/MessageQueue/backuplogs');
      expect(req.request.method).toBe('GET');
      req.flush({ Server: 's', Folder: 'f', Logs: [] });
    });
  });

  // BASE URL — fallback when EnvironmentService config is missing
  describe('baseUrl fallback', () => {
    it('should fall back to an empty base URL when Config is undefined', () => {
      environmentServiceMock.Config = undefined;

      service.getBackupLogs().subscribe();

      const req = httpMock.expectOne('/api/MessageQueue/backuplogs');
      expect(req.request.method).toBe('GET');
      req.flush({ Server: '', Folder: '', Logs: [] });
    });
  });
});
