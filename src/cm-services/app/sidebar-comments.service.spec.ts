import { TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/common';
import { UntypedFormBuilder, Validators } from '@angular/forms';

import { SidebarCommentsService } from './sidebar-comments.service';
import { CommentsObj, CrossTabObj, DocumentObj } from 'src/cm-model/sidebarComments';

describe('SidebarCommentsService', () => {
  let service: SidebarCommentsService;
  let mockDocument: Document;

  beforeEach(() => {
    mockDocument = document;
    TestBed.configureTestingModule({
      providers: [
        SidebarCommentsService,
        { provide: DOCUMENT, useValue: mockDocument },
      ],
    });
    service = TestBed.inject(SidebarCommentsService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should initialize showCommentSidebar as BehaviorSubject with false', () => {
      expect(service.showCommentSidebar.getValue()).toBeFalse();
    });

    it('should initialize doclistComments as BehaviorSubject with null', () => {
      expect(service.doclistComments.getValue()).toBeNull();
    });

    it('should initialize showDocumentSidebar as BehaviorSubject with false', () => {
      expect(service.showDocumentSidebar.getValue()).toBeFalse();
    });

    it('should initialize showCrossTabSidebar as BehaviorSubject with false', () => {
      expect(service.showCrossTabSidebar.getValue()).toBeFalse();
    });

    it('should initialize crossTabDetails as BehaviorSubject with null', () => {
      expect(service.crossTabDetails.getValue()).toBeNull();
    });

    it('should initialize crossTabCheckedCount signal with 0', () => {
      expect(service.crossTabCheckedCount()).toBe(0);
    });
  });

  describe('COMMENT SIDEBAR', () => {
    describe('getCommentSidebarStatus', () => {
      it('should return an observable of showCommentSidebar', (done) => {
        service.getCommentSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });

    describe('setCommentSidebarStatus', () => {
      it('should set showCommentSidebar to true', (done) => {
        service.setCommentSidebarStatus(true);
        service.getCommentSidebarStatus().subscribe((status) => {
          expect(status).toBeTrue();
          done();
        });
      });

      it('should set showCommentSidebar to false', (done) => {
        service.setCommentSidebarStatus(true);
        service.setCommentSidebarStatus(false);
        service.getCommentSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });
  });

  describe('COMMENT DETAILS', () => {
    const mockCommentsObj: CommentsObj = {
      id: 'test-comment-1',
      commentsData: 'Test comment data',
      isSecure: false,
      inSidebar: true,
    };

    describe('getCommentDetails', () => {
      it('should return an observable', () => {
        const result = service.getCommentDetails();
        expect(result).toBeDefined();
        expect(result.subscribe).toBeDefined();
      });
    });

    describe('setCommentDetails', () => {
      it('should emit CommentsObj when set', (done) => {
        service.getCommentDetails().subscribe((data) => {
          expect(data).toEqual(mockCommentsObj);
          done();
        });
        service.setCommentDetails(mockCommentsObj);
      });

      it('should emit string when set with string', (done) => {
        service.getCommentDetails().subscribe((data) => {
          expect(data).toBe('reset');
          done();
        });
        service.setCommentDetails('reset');
      });
    });
  });

  describe('DOCUMENT SIDEBAR', () => {
    describe('getDocumentSidebarStatus', () => {
      it('should return an observable of showDocumentSidebar', (done) => {
        service.getDocumentSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });

    describe('setDocumentSidebarStatus', () => {
      it('should set showDocumentSidebar to true', (done) => {
        service.setDocumentSidebarStatus(true);
        service.getDocumentSidebarStatus().subscribe((status) => {
          expect(status).toBeTrue();
          done();
        });
      });

      it('should set showDocumentSidebar to false', (done) => {
        service.setDocumentSidebarStatus(true);
        service.setDocumentSidebarStatus(false);
        service.getDocumentSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });
  });

  describe('DOCUMENT DETAILS', () => {
    const mockDocumentObj: DocumentObj = {
      patientOID: 123,
      encounterOID: 456,
      formOID: 789,
      documentLength: 5,
      id: 'doc-1',
    };

    describe('getDocumentDetails', () => {
      it('should return an observable', () => {
        const result = service.getDocumentDetails();
        expect(result).toBeDefined();
        expect(result.subscribe).toBeDefined();
      });
    });

    describe('setDocumentDetails', () => {
      it('should emit DocumentObj when set', (done) => {
        service.getDocumentDetails().subscribe((data) => {
          expect(data).toEqual(mockDocumentObj);
          done();
        });
        service.setDocumentDetails(mockDocumentObj);
      });

      it('should emit string when set with string', (done) => {
        service.getDocumentDetails().subscribe((data) => {
          expect(data).toBe('clear');
          done();
        });
        service.setDocumentDetails('clear');
      });
    });
  });

  describe('CROSS TAB SIDEBAR', () => {
    describe('getCrossTabSidebarStatus', () => {
      it('should return an observable of showCrossTabSidebar', (done) => {
        service.getCrossTabSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });

    describe('setCrossTabSidebarStatus', () => {
      it('should set showCrossTabSidebar to true', (done) => {
        service.setCrossTabSidebarStatus(true);
        service.getCrossTabSidebarStatus().subscribe((status) => {
          expect(status).toBeTrue();
          done();
        });
      });

      it('should set showCrossTabSidebar to false', (done) => {
        service.setCrossTabSidebarStatus(true);
        service.setCrossTabSidebarStatus(false);
        service.getCrossTabSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });
  });

  describe('CROSS TAB DETAILS', () => {
    const mockCrossTabObj: CrossTabObj = {
      crossTabs: [],
      profileOID: 100,
      profileName: 'Test Profile',
      checkedCount: 3,
    };

    describe('getCrossTabDetails', () => {
      it('should return an observable with initial null value', (done) => {
        service.getCrossTabDetails().subscribe((data) => {
          expect(data).toBeNull();
          done();
        });
      });
    });

    describe('setCrossTabDetails', () => {
      it('should emit CrossTabObj when set', (done) => {
        service.setCrossTabDetails(mockCrossTabObj);
        service.getCrossTabDetails().subscribe((data) => {
          expect(data).toEqual(mockCrossTabObj);
          done();
        });
      });

      it('should emit null when set with null', (done) => {
        service.setCrossTabDetails(mockCrossTabObj);
        service.setCrossTabDetails(null);
        service.getCrossTabDetails().subscribe((data) => {
          expect(data).toBeNull();
          done();
        });
      });
    });
  });

  describe('COMMENT TEMPLATE SIDEBAR', () => {
    describe('getCommentTemplateSidebarStatus/setCommentTemplateSidebarStatus', () => {
      // Verifies the status BehaviorSubject starts closed and round-trips through get/set.
      it('should initialize closed', (done) => {
        service.getCommentTemplateSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });

      it('should emit true after setCommentTemplateSidebarStatus(true)', (done) => {
        service.setCommentTemplateSidebarStatus(true);
        service.getCommentTemplateSidebarStatus().subscribe((status) => {
          expect(status).toBeTrue();
          done();
        });
      });
    });

    describe('getCommentTemplateDetails/setCommentTemplateDetails', () => {
      // Verifies the drawer's showMultiSelect/multiSelectLabel/allServices fields (added in this
      // PR for the QM/Blood template config) round-trip through the details BehaviorSubject.
      it('should initialize with null details', (done) => {
        service.getCommentTemplateDetails().subscribe((details) => {
          expect(details).toBeNull();
          done();
        });
      });

      it('should emit the full details object, including showMultiSelect/multiSelectLabel/allServices', (done) => {
        const details = {
          mode: 'edit' as const,
          name: 'QM Template',
          code: 'QMT1',
          functions: [],
          prompts: [],
          showMultiSelect: true,
          multiSelectLabel: 'Services',
          allServices: true,
        };
        service.setCommentTemplateDetails(details);
        service.getCommentTemplateDetails().subscribe((data) => {
          expect(data).toEqual(details);
          done();
        });
      });
    });

    describe('commentTemplateCloseRequest$/requestCommentTemplateClose', () => {
      // AB#1779855: new close-request channel - the drawer's Cancel/X no longer closes itself
      // directly, it asks the owning screen so an unsaved-changes modal can intercept first.
      it('should emit on commentTemplateCloseRequest$ when requestCommentTemplateClose is called', (done) => {
        service.commentTemplateCloseRequest$.subscribe(() => {
          expect(true).toBeTrue();
          done();
        });
        service.requestCommentTemplateClose();
      });

      it('should not emit before requestCommentTemplateClose is called', () => {
        const spy = jasmine.createSpy('closeRequestHandler');
        service.commentTemplateCloseRequest$.subscribe(spy);
        expect(spy).not.toHaveBeenCalled();
      });
    });
  });

  describe('adjustCommentSectionHeight', () => {
    let mockElemRef: any;
    let mockElement: any;
    let mockHostElem: any;

    beforeEach(() => {
      mockElement = {
        getBoundingClientRect: jasmine.createSpy('getBoundingClientRect').and.returnValue({
          bottom: 500,
          width: 400,
        }),
      };
      mockHostElem = document.createElement('div');
      mockHostElem.classList.add('new-comment');
    });

    it('should return element details when no pop-out element exists', () => {
      const sideBarSection = document.createElement('div');
      sideBarSection.id = 'side-bar-section';
      Object.defineProperty(sideBarSection, 'getBoundingClientRect', {
        value: () => ({ bottom: 500, width: 400 }),
      });

      const parentElement = document.createElement('div');
      parentElement.appendChild(sideBarSection);

      const newCommentElem = document.createElement('div');
      newCommentElem.classList.add('new-comment');
      parentElement.appendChild(newCommentElem);

      mockElemRef = {
        parentElement,
        querySelector: jasmine.createSpy('querySelector'),
      };

      spyOn(mockDocument, 'getElementsByClassName').and.returnValue([] as any);

      const result = service.adjustCommentSectionHeight(mockElemRef);

      expect(result.elemHeight).toBe(500 - 0); // bottom - headerHeight(0)
      expect(result.elemWidth).toBe(400 - 32); // width - padding(32)
      expect(result.hostElem).toBe(newCommentElem);
    });

    it('should use sidebarComment element when pop-out element exists', () => {
      const sidebarComment = document.createElement('div');
      sidebarComment.id = 'sidebarComment';
      Object.defineProperty(sidebarComment, 'getBoundingClientRect', {
        value: () => ({ bottom: 600, width: 350 }),
      });

      const popOutElem = document.createElement('div');
      popOutElem.classList.add('side-bar-popout');
      document.body.appendChild(popOutElem);

      const parentElement = document.createElement('div');
      const sideBarSection = document.createElement('div');
      sideBarSection.id = 'side-bar-section';
      parentElement.appendChild(sideBarSection);

      const newCommentElem = document.createElement('div');
      newCommentElem.classList.add('new-comment');
      parentElement.appendChild(newCommentElem);

      mockElemRef = {
        parentElement,
        querySelector: jasmine.createSpy('querySelector').and.returnValue(sidebarComment),
      };

      const result = service.adjustCommentSectionHeight(mockElemRef);

      expect(mockElemRef.querySelector).toHaveBeenCalledWith('#sidebarComment');
      expect(result.elemHeight).toBe(600 - 60); // bottom - headerHeight(60)
      expect(result.elemWidth).toBe(350 - 32); // width - padding(32)

      document.body.removeChild(popOutElem);
    });

    it('should use default-inquiry-textarea when new-comment is not found', () => {
      const sideBarSection = document.createElement('div');
      sideBarSection.id = 'side-bar-section';
      Object.defineProperty(sideBarSection, 'getBoundingClientRect', {
        value: () => ({ bottom: 500, width: 400 }),
      });

      const parentElement = document.createElement('div');
      parentElement.appendChild(sideBarSection);

      const inquiryTextarea = document.createElement('div');
      inquiryTextarea.classList.add('default-inquiry-textarea');
      parentElement.appendChild(inquiryTextarea);

      mockElemRef = {
        parentElement,
        querySelector: jasmine.createSpy('querySelector'),
      };

      spyOn(mockDocument, 'getElementsByClassName').and.returnValue([] as any);

      const result = service.adjustCommentSectionHeight(mockElemRef);

      expect(result.hostElem).toBe(inquiryTextarea);
    });

    it('should handle null elemRef gracefully', () => {
      spyOn(mockDocument, 'getElementsByClassName').and.returnValue([] as any);

      const result = service.adjustCommentSectionHeight(null);

      expect(result.element).toBeUndefined();
      expect(result.hostElem).toBeUndefined();
      expect(result.elemHeight).toBeNaN();
      expect(result.elemWidth).toBeNaN();
    });

    it('should handle undefined elemRef gracefully', () => {
      spyOn(mockDocument, 'getElementsByClassName').and.returnValue([] as any);

      const result = service.adjustCommentSectionHeight(undefined);

      expect(result.element).toBeUndefined();
      expect(result.hostElem).toBeUndefined();
    });

    it('should handle elemRef with no matching child elements', () => {
      const parentElement = document.createElement('div');

      mockElemRef = {
        parentElement,
        querySelector: jasmine.createSpy('querySelector'),
      };

      spyOn(mockDocument, 'getElementsByClassName').and.returnValue([] as any);

      const result = service.adjustCommentSectionHeight(mockElemRef);

      expect(result.element).toBeNull();
      expect(result.hostElem).toBeNull();
    });
  });

  // ─── ENC FACILITY CHANGE SIDEBAR (task 18.28) ────────────────────────────

  describe('ENC FACILITY CHANGE SIDEBAR', () => {
    describe('initial state', () => {
      it('should initialize showEncFacilityChangeSidebar as false', (done) => {
        service.getEncFacilityChangeSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });

    describe('getEncFacilityChangeSidebarStatus', () => {
      it('should return an observable of showEncFacilityChangeSidebar', (done) => {
        service.getEncFacilityChangeSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });

    describe('setEncFacilityChangeSidebarStatus', () => {
      it('should set showEncFacilityChangeSidebar to true', (done) => {
        service.setEncFacilityChangeSidebarStatus(true);
        service.getEncFacilityChangeSidebarStatus().subscribe((status) => {
          expect(status).toBeTrue();
          done();
        });
      });

      it('should set showEncFacilityChangeSidebar to false after being true', (done) => {
        service.setEncFacilityChangeSidebarStatus(true);
        service.setEncFacilityChangeSidebarStatus(false);
        service.getEncFacilityChangeSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });

    describe('requestCloseEncFacilityChangeSidebar', () => {
      // A separate close-request channel from the show/hide subject: the panel holds an encounter
      // record lock it must release on its way out, so closing it is a request, not a hide.
      it('should emit on encFacilityChangeCloseRequest$ without altering showEncFacilityChangeSidebar', (done) => {
        service.setEncFacilityChangeSidebarStatus(true);
        service.encFacilityChangeCloseRequest$.subscribe(() => {
          service.getEncFacilityChangeSidebarStatus().subscribe((status) => {
            expect(status).toBeTrue();
            done();
          });
        });
        service.requestCloseEncFacilityChangeSidebar();
      });
    });
  });

  // ─── GRAPH SCHEDULE SIDEBAR ───────────────────────────────────────────────

  describe('GRAPH SCHEDULE SIDEBAR', () => {
    describe('initial state', () => {
      it('should initialize showGraphScheduleSidebar as false', (done) => {
        service.getGraphScheduleSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });

    describe('getGraphScheduleSidebarStatus', () => {
      it('should return an observable of showGraphScheduleSidebar', (done) => {
        service.getGraphScheduleSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });

    describe('setGraphScheduleSidebarStatus', () => {
      it('should set showGraphScheduleSidebar to true', (done) => {
        service.setGraphScheduleSidebarStatus(true);
        service.getGraphScheduleSidebarStatus().subscribe((status) => {
          expect(status).toBeTrue();
          done();
        });
      });

      it('should set showGraphScheduleSidebar to false after being true', (done) => {
        service.setGraphScheduleSidebarStatus(true);
        service.setGraphScheduleSidebarStatus(false);
        service.getGraphScheduleSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });
  });

  // ─── PROFILE SCHEDULE SIDEBAR ─────────────────────────────────────────────

  describe('PROFILE SCHEDULE SIDEBAR', () => {
    describe('initial state', () => {
      it('should initialize showProfileScheduleSidebar as false', (done) => {
        service.getProfileScheduleSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });

    describe('getProfileScheduleSidebarStatus', () => {
      it('should return an observable of showProfileScheduleSidebar', (done) => {
        service.getProfileScheduleSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });

    describe('setProfileScheduleSidebarStatus', () => {
      it('should set showProfileScheduleSidebar to true', (done) => {
        service.setProfileScheduleSidebarStatus(true);
        service.getProfileScheduleSidebarStatus().subscribe((status) => {
          expect(status).toBeTrue();
          done();
        });
      });

      it('should set showProfileScheduleSidebar to false after being true', (done) => {
        service.setProfileScheduleSidebarStatus(true);
        service.setProfileScheduleSidebarStatus(false);
        service.getProfileScheduleSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });

  // ─── INTERQUAL SIDEBAR ────────────────────────────────────────────────

  describe('INTERQUAL SIDEBAR', () => {
    describe('initial state', () => {
      it('should initialize showInterQualSidebar as false', (done) => {
        service.getInterQualSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });

    describe('getInterQualSidebarStatus', () => {
      it('should return an observable of showInterQualSidebar', (done) => {
        service.getInterQualSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });

    describe('setInterQualSidebarStatus', () => {
      it('should set showInterQualSidebar to true', (done) => {
        service.setInterQualSidebarStatus(true);
        service.getInterQualSidebarStatus().subscribe((status) => {
          expect(status).toBeTrue();
          done();
        });
      });

      it('should set showInterQualSidebar to false after being true', (done) => {
        service.setInterQualSidebarStatus(true);
        service.setInterQualSidebarStatus(false);
        service.getInterQualSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });

    describe('independence from other sidebars', () => {
      it('should not affect comment sidebar when InterQual sidebar is toggled', (done) => {
        service.setCommentSidebarStatus(true);
        service.setInterQualSidebarStatus(false);
        service.getCommentSidebarStatus().subscribe((status) => {
          expect(status).toBeTrue();
          done();
        });
      });

      it('should not affect InterQual sidebar when comment sidebar is toggled', (done) => {
        service.setInterQualSidebarStatus(true);
        service.setCommentSidebarStatus(false);
        service.getInterQualSidebarStatus().subscribe((status) => {
          expect(status).toBeTrue();
          done();
        });
      });
    });

    describe('getInterQualDetails/setInterQualDetails', () => {
      it('should emit the pushed details payload', (done) => {
        service.getInterQualDetails().subscribe((details) => {
          expect(details).toEqual({ id: 'sidebarInterQual', encounterOID: 100 } as any);
          done();
        });
        service.setInterQualDetails({ id: 'sidebarInterQual', encounterOID: 100 });
      });
    });

    describe('notifyInterQualReviewSaved', () => {
      it('should emit on interQualReviewSaved$', (done) => {
        service.interQualReviewSaved$.subscribe(() => done());
        service.notifyInterQualReviewSaved();
      });
    });

    describe('isInterQualCommentInvalid', () => {
      const fb = new UntypedFormBuilder();

      it('should return false when the sidebar is closed, even with an invalid comment', () => {
        const physicianGroup = fb.group({ InterQualComments: ['', [Validators.maxLength(5)]] });
        service.setInterQualDetails({ physicianGroup });
        physicianGroup.get('InterQualComments').setValue('too long');
        expect(service.isInterQualCommentInvalid()).toBeFalse();
      });

      it('should return true when the sidebar is open and the comment is invalid', () => {
        const physicianGroup = fb.group({ InterQualComments: ['', [Validators.maxLength(5)]] });
        service.setInterQualSidebarStatus(true);
        service.setInterQualDetails({ physicianGroup });
        physicianGroup.get('InterQualComments').setValue('too long');
        expect(service.isInterQualCommentInvalid()).toBeTrue();
      });

      it('should return false when the sidebar is open and the comment is valid', () => {
        const physicianGroup = fb.group({ InterQualComments: ['', [Validators.maxLength(5)]] });
        service.setInterQualSidebarStatus(true);
        service.setInterQualDetails({ physicianGroup });
        expect(service.isInterQualCommentInvalid()).toBeFalse();
      });
    });
  });

    describe('isSmarTrackDefinitionSettingsBlocked', () => {
      it('should be true only while the sidebar is open and flagged blocked', () => {
        service.setSmarTrackDefinitionCloseBlocked(true);
        expect(service.isSmarTrackDefinitionSettingsBlocked()).toBeFalse();
        service.setSmarTrackDefinitionSidebarStatus(true);
        expect(service.isSmarTrackDefinitionSettingsBlocked()).toBeTrue();
        service.setSmarTrackDefinitionCloseBlocked(false);
        expect(service.isSmarTrackDefinitionSettingsBlocked()).toBeFalse();
      });
    });

    describe('independence from graph sidebar', () => {
      it('should not affect graph sidebar when profile sidebar is toggled', (done) => {
        service.setGraphScheduleSidebarStatus(true);
        service.setProfileScheduleSidebarStatus(false);
        service.getGraphScheduleSidebarStatus().subscribe((status) => {
          expect(status).toBeTrue();
          done();
        });
      });

      it('should not affect profile sidebar when graph sidebar is toggled', (done) => {
        service.setProfileScheduleSidebarStatus(true);
        service.setGraphScheduleSidebarStatus(false);
        service.getProfileScheduleSidebarStatus().subscribe((status) => {
          expect(status).toBeTrue();
          done();
        });
      });
    });
  });
});
