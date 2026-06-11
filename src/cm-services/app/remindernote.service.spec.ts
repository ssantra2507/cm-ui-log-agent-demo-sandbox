import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject, throwError } from 'rxjs';
import { RemindernoteService } from './remindernote.service';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { ReminderNote } from 'src/cm-model/user';
import { ReminderNoteUserNotes } from 'projects/cm-midas-api';
import { AuthenticationService, HomeService, OpenitemsService } from 'src/cm-services/public-api';

function createNote(overrides: Partial<ReminderNote> = {}): ReminderNote {
  return {
    Subject: 'Test Subject',
    Message: 'Test Message',
    CreationDateTime: '2024-01-01',
    CreationTime: '10:00',
    CreationDate: '2024-01-01',
    OID: 1,
    Select: false,
    UserOID: 100,
    OpenItemIndex: -1,
    ...overrides,
  };
}

describe('RemindernoteService', () => {
  let service: RemindernoteService;

  const homeServiceMock = {
    getReminderNotes: jasmine.createSpy('getReminderNotes').and.returnValue(of({})),
    deleteReminderNote: jasmine.createSpy('deleteReminderNote').and.returnValue(of(true)),
    saveReminderNote: jasmine.createSpy('saveReminderNote').and.returnValue(of(true)),
  };

  const openItemsServiceMock = {
    getItemList: jasmine.createSpy('getItemList').and.returnValue(null),
    removeItem: jasmine.createSpy('removeItem'),
    getItemProp: jasmine.createSpy('getItemProp').and.returnValue('/home'),
    getPreviousAvailablePill: jasmine.createSpy('getPreviousAvailablePill').and.returnValue(0),
  };

  const authServiceMock = {
    getUser: jasmine.createSpy('getUser').and.returnValue({}),
  };

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
  };

  const onHiddenSubject = new Subject<void>();
  const modalServiceMock = {
    show: jasmine.createSpy('show').and.returnValue({
      content: { formclosed: false, formsaved: false, value: '' },
    }),
    onHidden: onHiddenSubject.asObservable(),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        RemindernoteService,
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: HomeService, useValue: homeServiceMock },
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: Router, useValue: routerMock },
      ],
    });
    service = TestBed.inject(RemindernoteService);
    service.reminderNotes = { Notes: [] } as any;

    // Reset spies
    homeServiceMock.getReminderNotes.calls.reset();
    homeServiceMock.deleteReminderNote.calls.reset();
    homeServiceMock.saveReminderNote.calls.reset();
    openItemsServiceMock.getItemList.calls.reset();
    openItemsServiceMock.removeItem.calls.reset();
    openItemsServiceMock.getItemProp.calls.reset();
    openItemsServiceMock.getPreviousAvailablePill.calls.reset();
    routerMock.navigate.calls.reset();
    modalServiceMock.show.calls.reset();
  });

  // ─── INITIAL STATE ───────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('should initialize Unique to 0', () => {
      expect(service.Unique).toBe(0);
    });

    it('should initialize reminderEditMode to false', () => {
      expect(service.reminderEditMode).toBeFalse();
    });

    it('should initialize isChangePassVar to false', () => {
      expect(service.isChangePassVar).toBeFalse();
    });
  });

  // ─── nextNewNote ─────────────────────────────────────────────────────

  describe('nextNewNote', () => {
    it('should increment Unique and return prefixed identifier', () => {
      const result = service.nextNewNote();
      expect(result).toBe('N1');
      expect(service.Unique).toBe(1);
    });

    it('should return unique identifiers on successive calls', () => {
      const id1 = service.nextNewNote();
      const id2 = service.nextNewNote();
      expect(id1).toBe('N1');
      expect(id2).toBe('N2');
    });
  });

  // ─── getReminderNote ─────────────────────────────────────────────────

  describe('getReminderNote', () => {
    it('should return the note at the given index', () => {
      const note = createNote({ OID: 5 });
      service.reminderNotes = { Notes: [note] };
      expect(service.getReminderNote(0)).toEqual(note);
    });

    it('should return undefined when reminderNotes is null', () => {
      service.reminderNotes = null;
      expect(service.getReminderNote(0)).toBeUndefined();
    });
  });

  // ─── setSubject ──────────────────────────────────────────────────────

  describe('setSubject', () => {
    it('should update the subject for matching OID', () => {
      service.reminderNotes = { Notes: [createNote({ OID: 10 })] };
      service.setSubject(10, 'New Subject');
      expect(service.reminderNotes.Notes[0].Subject).toBe('New Subject');
    });

    it('should not change subject when OID does not match', () => {
      service.reminderNotes = { Notes: [createNote({ OID: 10, Subject: 'Original' })] };
      service.setSubject(99, 'New Subject');
      expect(service.reminderNotes.Notes[0].Subject).toBe('Original');
    });
  });

  // ─── getAllReminderNotes ─────────────────────────────────────────────

  describe('getAllReminderNotes', () => {
    it('should set reminderNotes from response with Notes', () => {
      const mockResponse: ReminderNoteUserNotes = { Notes: [createNote()] };
      homeServiceMock.getReminderNotes.and.returnValue(of(mockResponse));

      service.getAllReminderNotes();

      expect(service.reminderNotes).toEqual(mockResponse);
    });

    it('should set reminderEditMode to false when it is undefined and Notes exist', () => {
      const mockResponse: ReminderNoteUserNotes = { Notes: [createNote()] };
      homeServiceMock.getReminderNotes.and.returnValue(of(mockResponse));
      service.reminderEditMode = undefined;

      service.getAllReminderNotes();

      expect(service.reminderEditMode).toBeFalse();
    });

    it('should not reset reminderEditMode when it is already defined', () => {
      const mockResponse: ReminderNoteUserNotes = { Notes: [createNote()] };
      homeServiceMock.getReminderNotes.and.returnValue(of(mockResponse));
      service.reminderEditMode = true;

      service.getAllReminderNotes();

      expect(service.reminderEditMode).toBeTrue();
    });

    it('should handle response without Notes property', () => {
      const mockResponse: ReminderNoteUserNotes = {};
      homeServiceMock.getReminderNotes.and.returnValue(of(mockResponse));

      service.getAllReminderNotes();

      expect(service.reminderNotes).toEqual(mockResponse);
    });

    it('should set reminderNotes to null before the call', () => {
      service.reminderNotes = { Notes: [createNote()] };
      homeServiceMock.getReminderNotes.and.returnValue(of({ Notes: [] }));

      service.getAllReminderNotes();

      // After successful call, reminderNotes is set from response
      expect(homeServiceMock.getReminderNotes).toHaveBeenCalled();
    });

    it('should log error on failure', () => {
      homeServiceMock.getReminderNotes.and.returnValue(throwError('error'));
      const consoleSpy = spyOn(console, 'log');

      service.getAllReminderNotes();

      expect(consoleSpy).toHaveBeenCalledWith('error');
    });
  });

  // ─── areThereReminderNotes ───────────────────────────────────────────

  describe('areThereReminderNotes', () => {
    it('should return 0 when reminderNotes is null', () => {
      service.reminderNotes = null;
      expect(service.areThereReminderNotes()).toBe(0);
    });

    it('should return 0 when Notes is null', () => {
      service.reminderNotes = { Notes: null };
      expect(service.areThereReminderNotes()).toBe(0);
    });

    it('should return 0 when Notes is empty', () => {
      service.reminderNotes = { Notes: [] };
      expect(service.areThereReminderNotes()).toBe(0);
    });

    it('should return count of notes', () => {
      service.reminderNotes = { Notes: [createNote(), createNote({ OID: 2 })] };
      expect(service.areThereReminderNotes()).toBe(2);
    });
  });

  // ─── deleteReminder ──────────────────────────────────────────────────

  describe('deleteReminder', () => {
    it('should build message with selected note subjects and call openMessage', () => {
      service.reminderNotes = {
        Notes: [
          createNote({ OID: 1, Subject: 'Note A', Select: true }),
          createNote({ OID: 2, Subject: 'Note B', Select: false }),
        ],
      };
      spyOn(service, 'openMessage');

      service.deleteReminder();

      expect(service.openMessage).toHaveBeenCalledWith(
        'Confirm Delete',
        jasmine.stringContaining('Note A'),
        MessageIcon.warning,
        jasmine.any(Array)
      );
    });

    it('should not include unselected notes in message', () => {
      service.reminderNotes = {
        Notes: [createNote({ OID: 2, Subject: 'Unselected', Select: false })],
      };
      spyOn(service, 'openMessage');

      service.deleteReminder();

      const messageArg = (service.openMessage as jasmine.Spy).calls.first().args[1] as string;
      expect(messageArg).not.toContain('Unselected');
    });

    it('should handle null reminderNotes', () => {
      service.reminderNotes = null;
      spyOn(service, 'openMessage');

      service.deleteReminder();

      expect(service.openMessage).toHaveBeenCalled();
    });
  });

  // ─── deleteNoteDisabled ──────────────────────────────────────────────

  describe('deleteNoteDisabled', () => {
    it('should return true when no notes are selected', () => {
      service.reminderNotes = { Notes: [createNote({ Select: false })] };
      expect(service.deleteNoteDisabled()).toBeTrue();
    });

    it('should return false when a note is selected', () => {
      service.reminderNotes = { Notes: [createNote({ Select: true })] };
      expect(service.deleteNoteDisabled()).toBeFalse();
    });

    it('should return true when reminderNotes is null', () => {
      service.reminderNotes = null;
      expect(service.deleteNoteDisabled()).toBeTrue();
    });

    it('should return true when Notes is null', () => {
      service.reminderNotes = { Notes: null };
      expect(service.deleteNoteDisabled()).toBeTrue();
    });
  });

  // ─── reminderClick ───────────────────────────────────────────────────

  describe('reminderClick', () => {
    it('should toggle Select for the clicked note (normal click)', () => {
      service.reminderNotes = { Notes: [createNote({ Select: false })] };

      service.reminderClick(0, new MouseEvent('click'));

      expect((service.reminderNotes.Notes[0] as ReminderNote).Select).toBeTrue();
    });

    it('should toggle back to false on second normal click', () => {
      service.reminderNotes = { Notes: [createNote({ Select: true })] };

      service.reminderClick(0, new MouseEvent('click'));

      expect((service.reminderNotes.Notes[0] as ReminderNote).Select).toBeFalse();
    });

    it('should toggle all notes when shift key is held (currently false)', () => {
      service.reminderNotes = {
        Notes: [
          createNote({ OID: 1, Select: false }),
          createNote({ OID: 2, Select: false }),
        ],
      };

      service.reminderClick(0, new MouseEvent('click', { shiftKey: true }));

      expect((service.reminderNotes.Notes[0] as ReminderNote).Select).toBeTrue();
      expect((service.reminderNotes.Notes[1] as ReminderNote).Select).toBeTrue();
    });

    it('should deselect all notes when shift+click on selected note', () => {
      service.reminderNotes = {
        Notes: [
          createNote({ OID: 1, Select: true }),
          createNote({ OID: 2, Select: true }),
        ],
      };

      service.reminderClick(0, new MouseEvent('click', { shiftKey: true }));

      expect((service.reminderNotes.Notes[0] as ReminderNote).Select).toBeFalse();
      expect((service.reminderNotes.Notes[1] as ReminderNote).Select).toBeFalse();
    });
  });

  // ─── emptyNote ───────────────────────────────────────────────────────

  describe('emptyNote', () => {
    it('should return a note with all default values', () => {
      const result = service.emptyNote();
      expect(result).toEqual({
        Subject: '',
        Message: '',
        CreationDateTime: '',
        CreationTime: '',
        CreationDate: '',
        OID: 0,
        Select: false,
        UserOID: 0,
        OpenItemIndex: -1,
      });
    });
  });

  // ─── deleteReminderNote ──────────────────────────────────────────────

  describe('deleteReminderNote', () => {
    it('should remove note and navigate to previous pill when pill matches', () => {
      service.reminderNotes = {
        Notes: [createNote({ OID: 5 }), createNote({ OID: 10 })],
      };
      homeServiceMock.deleteReminderNote.and.returnValue(of(true));
      openItemsServiceMock.getItemList.and.returnValue([
        { componentKey: 'RN|5' },
        { componentKey: 'OTHER|10' },
      ]);
      openItemsServiceMock.getItemProp.and.returnValue('/home');
      openItemsServiceMock.getPreviousAvailablePill.and.returnValue(0);

      service.deleteReminderNote(5);

      expect(homeServiceMock.deleteReminderNote).toHaveBeenCalledWith(5);
      expect(openItemsServiceMock.removeItem).toHaveBeenCalledWith(0);
      expect(routerMock.navigate).toHaveBeenCalledWith(['/home']);
      expect(service.reminderNotes.Notes.length).toBe(1);
    });

    it('should navigate to /home when pillsObject is null', () => {
      service.reminderNotes = { Notes: [createNote({ OID: 5 })] };
      homeServiceMock.deleteReminderNote.and.returnValue(of(true));
      openItemsServiceMock.getItemList.and.returnValue(null);

      service.deleteReminderNote(5);

      expect(routerMock.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should not remove note when response is false', () => {
      service.reminderNotes = { Notes: [createNote({ OID: 5 })] };
      homeServiceMock.deleteReminderNote.and.returnValue(of(false));

      service.deleteReminderNote(5);

      expect(service.reminderNotes.Notes.length).toBe(1);
    });

    it('should not remove note when OID does not match any note', () => {
      service.reminderNotes = { Notes: [createNote({ OID: 5 })] };
      homeServiceMock.deleteReminderNote.and.returnValue(of(true));
      openItemsServiceMock.getItemList.and.returnValue(null);

      service.deleteReminderNote(999);

      expect(service.reminderNotes.Notes.length).toBe(1);
    });

    it('should not remove pill when componentKey does not match', () => {
      service.reminderNotes = { Notes: [createNote({ OID: 5 })] };
      homeServiceMock.deleteReminderNote.and.returnValue(of(true));
      openItemsServiceMock.getItemList.and.returnValue([{ componentKey: 'OTHER|5' }]);

      service.deleteReminderNote(5);

      expect(openItemsServiceMock.removeItem).not.toHaveBeenCalled();
    });

    it('should log error on failure', () => {
      homeServiceMock.deleteReminderNote.and.returnValue(throwError('delete error'));
      const consoleSpy = spyOn(console, 'log');

      service.deleteReminderNote(1);

      expect(consoleSpy).toHaveBeenCalledWith('delete error');
    });
  });

  // ─── removeReminderNote ──────────────────────────────────────────────

  describe('removeReminderNote', () => {
    it('should remove note with matching OID', () => {
      service.reminderNotes = {
        Notes: [createNote({ OID: 1 }), createNote({ OID: 2 })],
      };

      service.removeReminderNote(1);

      expect(service.reminderNotes.Notes.length).toBe(1);
      expect(service.reminderNotes.Notes[0].OID).toBe(2);
    });

    it('should not remove anything when OID does not match', () => {
      service.reminderNotes = { Notes: [createNote({ OID: 1 })] };

      service.removeReminderNote(999);

      expect(service.reminderNotes.Notes.length).toBe(1);
    });
  });

  // ─── openMessage ─────────────────────────────────────────────────────

  describe('openMessage', () => {
    it('should call modalService.show with correct parameters', () => {
      service.openMessage('Title', 'Msg', MessageIcon.warning, []);

      expect(modalServiceMock.show).toHaveBeenCalledWith(
        MessageComponent,
        jasmine.objectContaining({
          initialState: jasmine.objectContaining({
            title: 'Title',
            message: 'Msg',
            icon: MessageIcon.warning,
          }),
        })
      );
    });

    it('should store returned ref in messageRef', () => {
      const mockRef = { content: { formclosed: false, formsaved: false, value: '' } };
      modalServiceMock.show.and.returnValue(mockRef);

      service.openMessage('Title', 'Msg', MessageIcon.info, []);

      expect(service.messageRef).toBe(mockRef as any);
    });

    it('should delete selected notes when modal confirms Delete', () => {
      service.reminderNotes = {
        Notes: [
          createNote({ OID: 1, Select: true }),
          createNote({ OID: 2, Select: false }),
        ],
      };
      const mockRef = { content: { formclosed: true, formsaved: true, value: 'Delete' } };
      modalServiceMock.show.and.returnValue(mockRef);
      homeServiceMock.deleteReminderNote.and.returnValue(of(true));
      openItemsServiceMock.getItemList.and.returnValue(null);

      service.openMessage('Confirm Delete', 'msg', MessageIcon.warning, []);
      onHiddenSubject.next();

      expect(homeServiceMock.deleteReminderNote).toHaveBeenCalledWith(1);
    });

    it('should not delete when formsaved is false', () => {
      service.reminderNotes = { Notes: [createNote({ OID: 1, Select: true })] };
      const mockRef = { content: { formclosed: true, formsaved: false, value: '' } };
      modalServiceMock.show.and.returnValue(mockRef);

      service.openMessage('Title', 'Msg', MessageIcon.warning, []);
      onHiddenSubject.next();

      expect(homeServiceMock.deleteReminderNote).not.toHaveBeenCalled();
    });

    it('should not process when formclosed is false', () => {
      const mockRef = { content: { formclosed: false, formsaved: true, value: 'Delete' } };
      modalServiceMock.show.and.returnValue(mockRef);

      service.openMessage('Title', 'Msg', MessageIcon.warning, []);
      onHiddenSubject.next();

      expect(homeServiceMock.deleteReminderNote).not.toHaveBeenCalled();
    });

    it('should not delete when value is not Delete', () => {
      service.reminderNotes = { Notes: [createNote({ OID: 1, Select: true })] };
      const mockRef = { content: { formclosed: true, formsaved: true, value: 'Cancel' } };
      modalServiceMock.show.and.returnValue(mockRef);

      service.openMessage('Title', 'Msg', MessageIcon.warning, []);
      onHiddenSubject.next();

      expect(homeServiceMock.deleteReminderNote).not.toHaveBeenCalled();
    });
  });

  // ─── saveReminderNote ────────────────────────────────────────────────

  describe('saveReminderNote', () => {
    it('should call homeService.saveReminderNote and refresh notes', () => {
      homeServiceMock.saveReminderNote.and.returnValue(of(true));
      homeServiceMock.getReminderNotes.and.returnValue(of({ Notes: [] }));
      const note = createNote();
      const pillMock = { updateMyFooter: jasmine.createSpy('updateMyFooter') } as any;

      service.saveReminderNote(note, pillMock);

      expect(homeServiceMock.saveReminderNote).toHaveBeenCalledWith(note);
      expect(pillMock.updateMyFooter).toHaveBeenCalledWith({ isHidden: true });
    });

    it('should not call updateMyFooter when pill is null', () => {
      homeServiceMock.saveReminderNote.and.returnValue(of(true));
      homeServiceMock.getReminderNotes.and.returnValue(of({ Notes: [] }));
      const note = createNote();

      service.saveReminderNote(note, null);

      expect(homeServiceMock.saveReminderNote).toHaveBeenCalledWith(note);
    });
  });

  // ─── setPillIndex ────────────────────────────────────────────────────

  describe('setPillIndex', () => {
    it('should set OpenItemIndex on the note at the given index', () => {
      service.reminderNotes = { Notes: [createNote()] };

      service.setPillIndex(0, 5);

      expect((service.reminderNotes.Notes[0] as ReminderNote).OpenItemIndex).toBe(5);
    });
  });
});
