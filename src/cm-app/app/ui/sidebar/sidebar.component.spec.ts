import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { SidebarComponent } from './sidebar.component';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { UntypedFormBuilder, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RemindernoteService } from 'src/cm-services/app/remindernote.service';
import { CareManagementFunctions, CMFunction } from 'src/cm-model/classes/care-management-functions';
import * as testData from '../../test-data/variables';
import { AuthenticationService } from 'src/cm-services/public-api';
import { Directive } from '@angular/core';
import { ToastrModule } from 'ngx-toastr';
import { HttpClientModule } from '@angular/common/http';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
  MidasFunctions,
  RDEService,
  FocusService,
  FunctionListItem,
  Dictionary,
  DictFilter,
} from 'projects/cm-midas-api';
import { RemoteDataentryLookupComponent } from 'src/cm-core/modal/openremotedataentry/openremotedataentry.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { RdeParameterLookupComponent } from 'src/cm-core/modal/rde-parameter-lookup/rde-parameter-lookup.component';
import { MenuService } from 'src/cm-services/core/menu.service';
import { By } from '@angular/platform-browser';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { of } from 'rxjs';

@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }
}

describe('SidebarComponent', () => {
  let reminderNoteService: RemindernoteService;
  let component: SidebarComponent;
  let fixture: ComponentFixture<SidebarComponent>;
  let modalService: BsModalService;
  let storeMock = {};
  let localStorageSetSpy;
  beforeEach(async () => {
    TestBed.configureTestingModule({
      declarations: [SidebarComponent, RemoteDataentryLookupComponent],
      imports: [
        RouterTestingModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ModalModule.forRoot(),
        TooltipModule.forRoot(),
        FormsModule,
        ReactiveFormsModule,
        HttpClientModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        BsModalService,
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        ApiCoreService,
        ApiAuthService,
        ApiHomeService,
        ApiHelpService,
        UntypedFormBuilder,
        CMValidators,
        ApiEncounterService,
        RDEService,
        FocusService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(SidebarComponent);
    component = fixture.componentInstance;
    reminderNoteService = TestBed.inject(RemindernoteService);
    localStorageSetSpy = spyOn(localStorage, 'setItem').and.callFake((key: string, value: any) => {
      storeMock[key] = value;
    });
    fixture.detectChanges();
  });

  it('Item Text', () => {
    expect(component.getItemText({ ButtonText: '' })).toEqual('');
    expect(component.getItemText({ ButtonText: 'Abc~Def' })).toEqual('Abc');
    expect(component.getItemText({ ButtonText: 'AbcDef' })).toEqual('AbcDef');
  });

  xit('Favorites Enabled', () => {
    localStorageSetSpy('ShowFavorites', 'Y');
    expect(component.FavoritesEnabled()).toBeTruthy();
    localStorageSetSpy('ShowFavorites', '');
    expect(component.FavoritesEnabled()).toBeTruthy();
  });

  xit('Reminders Enabled', () => {
    localStorageSetSpy('ShowReminderNotes', 'Y');
    expect(component.RemindersEnabled()).toBeTruthy();
    localStorageSetSpy('ShowReminderNotes', '');
    expect(component.RemindersEnabled()).toBeTruthy();
  });

  xit('Side Bar Enabled', () => {
    localStorageSetSpy('ShowFavorites', 'Y');
    localStorageSetSpy('ShowReminderNotes', 'Y');
    // expect(component.SideBarEnabled()).toBeTruthy();
    localStorageSetSpy('ShowFavorites', 'Y');
    localStorageSetSpy('ShowReminderNotes', 'N');
    // expect(component.SideBarEnabled()).toBeTruthy();
    localStorageSetSpy('ShowFavorites', 'N');
    localStorageSetSpy('ShowReminderNotes', 'Y');
    // expect(component.SideBarEnabled()).toBeTruthy();
  });

  it('Has SubFields', () => {
    expect(component.functionItemHasSubFields({ FunctionCode: 'REG' })).toBeFalsy();
    expect(component.functionItemHasSubFields({ FunctionCode: 'SR' })).toBeTruthy();
    expect(component.functionItemHasSubFields({ FunctionCode: 'FPRE' })).toBeFalsy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`getUserFavoriteObject`, () => {
    it(`should return object`, () => {
      // Arrange
      const midasItem = {
        ButtonText: 'test',
        FunctionCode: MidasFunctions.REG,
      };
      //Act
      const obj = component.getUserFavoriteObject(midasItem);
      // Assert
      expect(obj).toBeDefined();
    });
  });

  describe(`deleteReminderNote`, () => {
    it(`should delete Reminder Note`, () => {
      // Arrange
      const deleteReminderNoteSpy = spyOn(reminderNoteService, 'deleteReminderNote').and.callThrough();

      // Act
      component.deleteReminderNote(1);

      // Assert
      expect(deleteReminderNoteSpy).toHaveBeenCalled();
    });
  });

  describe(`getItemText`, () => {
    it(`should get item text`, () => {
      // Assert
      expect(component.getItemText({ ButtonText: 'Abc~Def' })).toEqual('Abc');
    });

    it(`should return empty string`, () => {
      // Assert
      expect(component.getItemText(null)).toEqual('');
    });
  });

  describe(`getFunctionItemSubFields`, () => {
    it(`should get function item sub fields`, () => {
      // Arrange
      const functionItem = {
        Focus: {
          OID: 1,
          Name: 'test~test',
        },
      };

      // Act

      // Assert
      expect(component.getFunctionItemSubFields(functionItem)).toEqual(['test']);
    });
  });

  xdescribe(`getRNState`, () => {
    it(`should get RN state`, () => {
      // Arrange
      spyOn(component, 'getReminderNotes').and.returnValue({
        Notes: [
          {
            CreationDateTime: 'test',
            CreationDate: 'test',
            CreationTime: 'test',
            Message: 'test',
            Subject: 'test',
            OID: 1,
            UserOID: 1,
          },
        ],
      });

      // Assert
      expect(component.getRNState()).toEqual(false);
    });

    it(`should get RN state`, () => {
      // Arrange
      spyOn(component, 'getReminderNotes').and.returnValue({
        Notes: [
          {
            CreationDateTime: 'test',
            CreationDate: 'test',
            CreationTime: 'test',
            Message: 'test',
            Subject: 'test',
            OID: 1,
            UserOID: 1,
          },
        ],
      });

      // Assert
      expect(component.getRNState()).toEqual(false);
    });

    it(`should get RN state`, () => {
      // Arrange
      spyOn(component, 'getReminderNotes').and.returnValue({
        Notes: [
          {
            CreationDateTime: 'test',
            CreationDate: 'test',
            CreationTime: 'test',
            Message: 'test',
            Subject: 'test',
            OID: 1,
            UserOID: 1,
          },
          {
            CreationDateTime: 'test',
            CreationDate: 'test',
            CreationTime: 'test',
            Message: 'test',
            Subject: 'test',
            OID: 1,
            UserOID: 1,
          },
        ],
      });

      // Assert
      expect(component.getRNState()).toEqual(false);
    });

    it('openProcessFocusLookup', () => {
      type UICMFunction = FunctionListItem & CMFunction;
      const service: MenuService = TestBed.inject(MenuService);
      const openProcessFocusLookup = spyOn(component, 'openProcessFocusLookup').and.callThrough();
      const showSpy = spyOn(modalService, 'show').and.callThrough();
      const mockArgs: UICMFunction = {
        ClickAction: 'openFocusLookup',
        DisplayCode: 'ESD',
        DisplayName: 'Open Process Focus Lookup',
        FunctionCode: 'FPRE',
        LookupOptions: { LookupTitle: 'Open Process Focus Lookup' },
      };
      component.openProcessFocusLookup(mockArgs);
      expect(component.openProcessFocusLookup).toHaveBeenCalled();

      // component.openProcessRemoteDataEntryLookup(args, event, null);
      // component.bsModalRef = modalService.show(RemoteDataentryLookupComponent, modalOptions);
      // // Assert
      // expect(component.openProcessRemoteDataEntryLookup).toHaveBeenCalled();
      // expect(showSpy).toHaveBeenCalled();
    });

    it('call openProcessRemoteDataEntryLookup method', () => {
      spyOn(component, 'openProcessRemoteDataEntryLookup').and.callThrough();
      let event = jasmine.createSpyObj('e', ['preventDefault']);
      var args: CMFunction = {
        FunctionCode: MidasFunctions.RDEEHE,
      };
      const showSpy = spyOn(modalService, 'show').and.callThrough();
      const modalOptions = {
        initialState: {
          title: 'test',
          message: 'test',
          icon: 'test',
          cancelbuttontext: 'test',
          cancelstyle: 'test',
          responseButtons: [{ text: 'test', value: 'test' }],
        },
        animated: true,
        keyboard: false,
        backdrop: 'static' as 'static',
        ignoreBackdropClick: true,
        class: 'message-dialog',
      };
      // Act
      component.openProcessRemoteDataEntryLookup(args, event, null);
      component.bsModalRef = modalService.show(RemoteDataentryLookupComponent, modalOptions);
      // Assert
      expect(component.openProcessRemoteDataEntryLookup).toHaveBeenCalled();
      expect(showSpy).toHaveBeenCalled();
    });
    it('call openRemoteDataEntryParameterLookup method', () => {
      spyOn(component, 'openRemoteDataEntryParameterLookup').and.callThrough();
      let event = jasmine.createSpyObj('e', ['preventDefault']);
      var args: CMFunction = {
        FunctionCode: MidasFunctions.RDEEHE,
      };
      const showSpy = spyOn(modalService, 'show').and.callThrough();
      const modalOptions = {
        initialState: {
          title: 'test',
          message: 'test',
          icon: 'test',
          cancelbuttontext: 'test',
          cancelstyle: 'test',
          responseButtons: [{ text: 'test', value: 'test' }],
        },
        animated: true,
        keyboard: false,
        backdrop: 'static' as 'static',
        ignoreBackdropClick: true,
        class: 'message-dialog',
      };
      // Act
      component.openRemoteDataEntryParameterLookup(args, event, null);
      component.bsModalRef = modalService.show(RdeParameterLookupComponent, modalOptions);
      // Assert
      expect(component.openRemoteDataEntryParameterLookup).toHaveBeenCalled();
      expect(showSpy).toHaveBeenCalled();
    });

    // it('openProcessFocusLookup', () => {
    //   type UICMFunction = FunctionListItem & CMFunction;
    //   // const service: MenuService = TestBed.inject(MenuService);
    //   const openProcessFocusLookup = spyOn(component, 'openProcessFocusLookup').and.callThrough();
    //   const mockArgs: UICMFunction = {
    //     ClickAction: 'openFocusLookup',
    //     DisplayCode: 'ESD',
    //     DisplayName: 'User Fields Definition',
    //     FunctionCode: 'ESD',
    //     LookupOptions: { LookupTitle: 'User Fields Definition' },
    //   };
    //   component.openProcessFocusLookup(mockArgs);
    //   expect(openProcessFocusLookup).toHaveBeenCalled();
    // });

    it(`clickEventHandler - openRemoteDataEntryLookup`, () => {
      spyOn(component, 'openProcessRemoteDataEntryLookup').and.callThrough();
      spyOn(component, 'clickEventHandler').and.callThrough();

      let event = jasmine.createSpyObj('e', ['preventDefault']);
      var args: CMFunction = {
        FunctionCode: MidasFunctions.RDEEHE,
      };
      component.clickEventHandler('openRemoteDataEntryLookup', event, args);
      expect(component.clickEventHandler).toHaveBeenCalled();
      expect(component.openProcessRemoteDataEntryLookup).toHaveBeenCalled();
    });

    it(`clickEventHandler - openPatientLookup`, () => {
      //spyOn(component, 'openPatientLookup');
      spyOn(component, 'clickEventHandler');

      let event = jasmine.createSpyObj('e', ['preventDefault']);
      var args: CMFunction = {
        FunctionCode: MidasFunctions.RDEEHE,
      };
      component.clickEventHandler('openPatientLookup', event, args);
      expect(component.clickEventHandler).toHaveBeenCalled();
      //expect(component.openPatientLookup).toHaveBeenCalled();
    });

    it(`clickEventHandler - openFocusLookup`, () => {
      spyOn(component, 'clickEventHandler');

      let event = jasmine.createSpyObj('e', ['preventDefault']);
      var args: CMFunction = {
        FunctionCode: MidasFunctions.RDEEHE,
      };
      component.clickEventHandler('openFocusLookup', event, args);
      expect(component.clickEventHandler).toHaveBeenCalled();
    });

    it(`clickEventHandler - routerLink`, () => {
      spyOn(component, 'clickEventHandler');

      let event = jasmine.createSpyObj('e', ['preventDefault']);
      var args: CMFunction = {
        FunctionCode: MidasFunctions.RDEEHE,
      };
      component.clickEventHandler('routerLink', event, args);
      expect(component.clickEventHandler).toHaveBeenCalled();
    });
  });

  describe('sideBarComponent Styles', () => {
    const rgbCodeToHex = (rbgColorFormat) =>
      `#${rbgColorFormat
        .match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/)
        .slice(1)
        .map((n) => parseInt(n, 10).toString(16).padStart(2, '0'))
        .join('')}`;
    it('.sidenav-section', () => {
      const el = fixture?.debugElement?.query(By.css('.sidenav-section')).nativeElement;
      const accessProperties = getComputedStyle(el);
      const bgColor = rgbCodeToHex(accessProperties?.backgroundColor);
      const border_color = rgbCodeToHex(accessProperties?.borderColor);
      expect([bgColor, border_color, accessProperties?.borderWidth, accessProperties?.borderStyle]).toEqual([
        '#ffffff',
        '#c0c7cf',
        '1px',
        'solid',
      ]);
    });
    it('sidebar-item', () => {
      const el = fixture?.debugElement?.query(By.css('.sidebar-item')).nativeElement;
      const accessProperties = getComputedStyle(el);
      const borderTopColor = rgbCodeToHex(accessProperties?.borderTopColor);
      const borderBottomColor = rgbCodeToHex(accessProperties?.borderBottomColor);
      expect([
        borderTopColor,
        borderBottomColor,
        accessProperties?.borderTopWidth,
        accessProperties?.borderBlockWidth,
        accessProperties?.borderTopStyle,
        accessProperties?.borderBottomStyle,
      ]).toEqual(['#c0c7cf', '#c0c7cf', '1px', '1px', 'solid', 'solid']);
    });
    it('sidebar-item-header', () => {
      const el = fixture?.debugElement?.query(By.css('.sidebar-item-header')).nativeElement;
      const accessProperties = getComputedStyle(el);
      const color = rgbCodeToHex(accessProperties?.color);
      expect([color, accessProperties?.fontFamily, accessProperties?.fontWeight, accessProperties?.fontSize]).toEqual([
        '#292e35',
        'Lato',
        '700',
        '14px',
      ]);
    });
    it('sidenav-item', () => {
      const el = fixture?.debugElement?.query(By.css('.sidenav-item')).nativeElement;
      const accessProperties = getComputedStyle(el);
      const color = rgbCodeToHex(accessProperties?.color);
      expect([color, accessProperties?.fontFamily, accessProperties?.fontWeight, accessProperties?.fontSize]).toEqual([
        '#007b97',
        'Lato',
        '400',
        '14px',
      ]);
    });
    it('time-stamp', () => {
      const el = fixture?.debugElement?.queryAll(By.css('.time-stamp'));
      for (let i = 0; i < el?.length; i++) {
        const accessProperties = getComputedStyle(el[i].nativeElement);
        const color = rgbCodeToHex(accessProperties?.color);
        expect([color, accessProperties?.fontFamily, accessProperties?.fontWeight, accessProperties?.fontSize]).toEqual(
          ['#5f6268', 'Lato', '400', '12px']
        );
      }
    });
  });

  describe('sidebar comments', () => {
    it('should close comments',() => {
      component.closeComments();
      expect(component.showComments).toBeFalse();
    })

    it('register sidebar comments', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const UIService = fixture.debugElement.injector.get(UIControlComponentService);
      const commentStatusSpy = spyOn(sideBarService, 'getCommentSidebarStatus').and.returnValue(of(true));
      const commentDetailsSpy = spyOn(sideBarService, 'getCommentDetails').and.returnValue(of({
        showTemplateSelection: true,
        isSecure: true,
        templateOrigin: Dictionary?.HCMCommentsTemplates531,
        filterTemplates: DictFilter?.HCMCommentTemplate,
        templateFunction: 'test',
        commentsData: '',
        overrideSecure: true,
        id: 'testComment',
        inSidebar: true
      }));
      const UICompSpy = spyOn(UIService, 'setTemplateParams').and.callThrough();

      component.ngOnInit();

      expect(commentStatusSpy).toHaveBeenCalled();
      expect(commentDetailsSpy).toHaveBeenCalled();
      expect(component.showComments).toBeTrue();
      expect(component?.commentsDetails).toEqual({
        showTemplateSelection: true,
        isSecure: true,
        templateOrigin: Dictionary?.HCMCommentsTemplates531,
        filterTemplates: DictFilter?.HCMCommentTemplate,
        templateFunction: 'test',
        commentsData: '',
        overrideSecure: true,
        id: 'testComment',
        inSidebar: true
      });
      expect(UICompSpy).toHaveBeenCalled();
    })

    it('skip register sidebar comments if status false', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const UIService = fixture.debugElement.injector.get(UIControlComponentService);
      const commentStatusSpy = spyOn(sideBarService, 'getCommentSidebarStatus').and.returnValue(of(false));
      const commentDetailsSpy = spyOn(sideBarService, 'getCommentDetails').and.callThrough();
      const UICompSpy = spyOn(UIService, 'setTemplateParams').and.callThrough();

      component.ngOnInit();

      expect(commentStatusSpy).toHaveBeenCalled();
      expect(commentDetailsSpy).not.toHaveBeenCalled();
      expect(component.showComments).toBeFalse();
      expect(component?.commentsDetails).toEqual({});
      expect(UICompSpy).not.toHaveBeenCalled();
    })

    it('should update comments on change and has valid string', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const commentStatusSpy = spyOn(sideBarService, 'setCommentDetails').and.callThrough();
      const commentSidebarStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component?.commentValueChange('abc');
      
      expect(commentStatusSpy).toHaveBeenCalled();
      expect(commentSidebarStatusSpy).toHaveBeenCalled();
    })

    it('should not update comments on change if has invalid string', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const commentStatusSpy = spyOn(sideBarService, 'setCommentDetails').and.callThrough();
      const commentSidebarStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component?.commentValueChange(undefined);
      
      expect(commentStatusSpy).not.toHaveBeenCalled();
      expect(commentSidebarStatusSpy).not.toHaveBeenCalled();
    })
  })
});
