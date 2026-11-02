import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import {
  MsgBoardMessageDefinition,
  MsgBoardMessageDefinitions,
  MsgBoardMessageRecipient,
} from 'projects/cm-midas-api';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { MessageBoardService } from './message-board.service';

describe('MessageBoardService', () => {
  let service: MessageBoardService;
  let httpMock: HttpTestingController;

  const API = 'https://api.test';
  const mockEnvironmentService = {
    Config: { ApiUrl: API },
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [MessageBoardService, { provide: EnvironmentService, useValue: mockEnvironmentService }],
    });
    service = TestBed.inject(MessageBoardService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getMessageBoardDefinitions()', () => {
    // Verifies the GET target and that all three booleans serialize as string params, with the
    // optional `search` param omitted when not supplied.
    it('should GET the definitions endpoint with the three flags as string params and no search', () => {
      service.getMessageBoardDefinitions(true, false, true).subscribe();

      const req = httpMock.expectOne(
        (r) =>
          r.url === `${API}/api/MessageBoard/definitions` &&
          r.params.get('getAll') === 'true' &&
          r.params.get('sentToYou') === 'false' &&
          r.params.get('includeExpired') === 'true'
      );
      expect(req.request.method).toBe('GET');
      expect(req.request.params.has('search')).toBeFalse();
      req.flush({ Definitions: [] } as MsgBoardMessageDefinitions);
    });

    // Verifies the opposite flag combination serializes correctly too (all three booleans covered).
    it('should serialize getAll=false, sentToYou=true, includeExpired=false', () => {
      service.getMessageBoardDefinitions(false, true, false).subscribe();

      const req = httpMock.expectOne(
        (r) =>
          r.params.get('getAll') === 'false' &&
          r.params.get('sentToYou') === 'true' &&
          r.params.get('includeExpired') === 'false'
      );
      req.flush({ Definitions: [] } as MsgBoardMessageDefinitions);
    });

    // Verifies the optional subject search is appended as a param only when a non-empty value is given.
    it('should include the search param when a search term is provided', () => {
      service.getMessageBoardDefinitions(true, false, false, 'flu clinic').subscribe();

      const req = httpMock.expectOne((r) => r.params.get('search') === 'flu clinic');
      expect(req.request.method).toBe('GET');
      req.flush({ Definitions: [] } as MsgBoardMessageDefinitions);
    });

    // Verifies the response body is passed through untouched to the subscriber.
    it('should return the definitions response body', () => {
      let result: MsgBoardMessageDefinitions | undefined;
      service.getMessageBoardDefinitions(true, false, false).subscribe((r) => (result = r));

      const body = { Definitions: [{ Subject: 'Hi' } as MsgBoardMessageDefinition] };
      httpMock.expectOne((r) => r.url === `${API}/api/MessageBoard/definitions`).flush(body);

      expect(result).toEqual(body);
    });
  });

  describe('saveMessageBoardMessage()', () => {
    // Verifies the POST target and that the payload wraps the message with the client's local
    // wall-clock date-time in the legacy "M/d/yyyy HH:mm:ss" format, not a UTC instant.
    it('should POST the message wrapped with the local clientDateTime', () => {
      const message = { Subject: 'Outage' } as MsgBoardMessageDefinition;
      const clientDateTime = new Date(2026, 0, 15, 9, 5, 7);

      service.saveMessageBoardMessage(message, clientDateTime).subscribe();

      const req = httpMock.expectOne(`${API}/api/MessageBoard/save`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        message,
        clientDateTime: '1/15/2026 09:05:07',
      });
      req.flush(true);
    });

    // Verifies the boolean success flag flows back to the subscriber.
    it('should return the boolean result', () => {
      let result: boolean | undefined;
      service.saveMessageBoardMessage({} as MsgBoardMessageDefinition, new Date()).subscribe((r) => (result = r));

      httpMock.expectOne(`${API}/api/MessageBoard/save`).flush(true);

      expect(result).toBeTrue();
    });
  });

  describe('deleteMessageBoardMessages()', () => {
    // Verifies the POST target and that the definitions are wrapped under a Definitions key.
    it('should POST the definitions under a Definitions key', () => {
      const definitions = [{ Subject: 'A' } as MsgBoardMessageDefinition];

      service.deleteMessageBoardMessages(definitions).subscribe();

      const req = httpMock.expectOne(`${API}/api/MessageBoard/delete`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ Definitions: definitions });
      req.flush(true);
    });
  });

  describe('getMessageBoardRecipient()', () => {
    // Verifies the OID-scoped GET target used to re-resolve a typeahead pick before adding it.
    it('should GET the recipient endpoint scoped by oid', () => {
      service.getMessageBoardRecipient(42).subscribe();

      const req = httpMock.expectOne(`${API}/api/MessageBoard/recipient/42`);
      expect(req.request.method).toBe('GET');
      req.flush({} as MsgBoardMessageRecipient);
    });

    // Verifies the resolved recipient flows back to the subscriber.
    it('should return the resolved recipient', () => {
      let result: MsgBoardMessageRecipient | undefined;
      const recipient = { Recipient: { OID: 42, Name: 'Doe, Jane' } } as MsgBoardMessageRecipient;
      service.getMessageBoardRecipient(42).subscribe((r) => (result = r));

      httpMock.expectOne(`${API}/api/MessageBoard/recipient/42`).flush(recipient);

      expect(result).toEqual(recipient);
    });
  });

  describe('setupMessageBoardRecipientDLU()', () => {
    // Verifies the DLU-priming POST target and its empty body — the recipient typeahead returns
    // nothing until this has run for the session.
    it('should POST an empty body to the recipientdlusetup endpoint', () => {
      service.setupMessageBoardRecipientDLU().subscribe();

      const req = httpMock.expectOne(`${API}/api/MessageBoard/recipientdlusetup`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({});
      req.flush(true);
    });
  });

  describe('baseUrl fallback', () => {
    // Verifies the service falls back to a relative URL when EnvironmentService has no ApiUrl config,
    // rather than embedding the literal 'undefined' in the request path.
    it('should use an empty base URL when Config.ApiUrl is unavailable', () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [HttpClientTestingModule],
        providers: [MessageBoardService, { provide: EnvironmentService, useValue: {} }],
      });
      const svc = TestBed.inject(MessageBoardService);
      const mock = TestBed.inject(HttpTestingController);

      svc.setupMessageBoardRecipientDLU().subscribe();

      mock.expectOne('/api/MessageBoard/recipientdlusetup').flush(true);
      mock.verify();
    });
  });
});
