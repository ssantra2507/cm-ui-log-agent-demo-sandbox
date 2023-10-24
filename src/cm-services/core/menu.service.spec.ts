import { fakeAsync, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { MenuService } from './menu.service';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService, BsModalRef, ModalModule } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { ToastrModule } from 'ngx-toastr';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  EncounterService,
  FocusService,
  FunctionListItem,
  HelpService,
  PatientService,
  RDEService,
} from 'projects/cm-midas-api';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';

describe('MenuService', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [
        RouterTestingModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        ModalModule.forRoot(),
        ReactiveFormsModule,
      ],
      providers: [
        BsModalService,
        BsModalRef,
        ComponentLoaderFactory,
        PositioningService,
        AuthenticationService,
        ApiAuthService,
        CoreService,
        ApiCoreService,
        PatientService,
        FocusService,
        EncounterService,
        HelpService,
        Utilities,
        RDEService,
        CMValidators,
      ],
    })
  );

  it('should be created', () => {
    const service: MenuService = TestBed.inject(MenuService);
    expect(service).toBeTruthy();
  });

  it('should have menuItems', () => {
    const service: MenuService = TestBed.inject(MenuService);
    const menuItems = service.getMenuItems();
    expect(menuItems).toBeTruthy();
  });

  it('should have menuItems', fakeAsync(() => {
    const service: MenuService = TestBed.inject(MenuService);
    const menuItems = spyOn(service, 'getMenuItems').and.callThrough();
    service.getMenuItems();
    expect(menuItems).toHaveBeenCalled();
  }));

  // it('should open reports lookup', () => {
  //   const service: MenuService = TestBed.inject(MenuService);
  //   const reportLookupSpy = spyOn(service, 'openReportsLookup').and.callThrough();
  //   const eventMock = {
  //     originalEvent: {
  //       isTrusted: true,
  //       preventDefault: () => true,
  //     },
  //     item: {
  //       label: 'Manage Reports',
  //       styleClass: 'p-submenu-dropdown-item',
  //     },
  //   };
  //   service.openReportsLookup(eventMock, false);
  //   expect(reportLookupSpy).toHaveBeenCalled();
  // });

  it('should open patient loopup', () => {
    const service: MenuService = TestBed.inject(MenuService);
    const openPatientLookupSpy = spyOn(service, 'openPatientLookup').and.callThrough();
    const functionMock: CMFunction = {
      FunctionCode: 'DC',
      DisplayName: 'Discharge',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
        LookupTitle: 'Discharge Entry',
      },
      DisplayCode: 'DC',
    };
    const eventMock = {
      originalEvent: {
        isTrusted: true,
        preventDefault: () => true,
      },
      item: {
        label: 'Discharge',
        icon: '',
        styleClass: 'p-submenu-dropdown-item',
        badge: 'openPatientLookup',
        title: null,
      },
    };
    service.openPatientLookup(functionMock, eventMock);
    expect(openPatientLookupSpy).toHaveBeenCalled();
  });

  xit('should open focus lookup', () => {
    const service: MenuService = TestBed.inject(MenuService);
    const openFocusLookupSpy = spyOn(service, 'openFocusLookup').and.callThrough();
    const cmfunctionMock: CMFunction = {
      FunctionCode: 'ANGFE',
      DisplayCode: 'FS',
      DisplayName: 'Focus Study',
      ClickAction: 'openFocusLookup',
      LookupOptions: {
        LookupTitle: 'Focus Study',
      },
    };

    const eventMock = {
      originalEvent: {
        isTrusted: true,
        preventDefault: () => true,
      },
      item: {
        label: 'Focus Study',
        icon: 'menu-item-circle-FS',
        styleClass: 'p-submenu-dropdown-item',
        badge: 'openFocusLookup',
        title: null,
      },
    };
    service.openFocusLookup(cmfunctionMock, eventMock);
    expect(openFocusLookupSpy).toHaveBeenCalled();
  });

  it('should open open Remote Data Entry Parameter Lookup', () => {
    const service: MenuService = TestBed.inject(MenuService);
    const rdeParameterLookup = spyOn(service, 'openRemoteDataEntryParameterLookup').and.callThrough();
    const functionMock: CMFunction = {
      FunctionCode: 'RDEP',
      DisplayName: 'RDE Parameters',
      ClickAction: 'openRemoteDataEntryLookup',
      LookupOptions: {
        ReadOnly: false,
      },
      DisplayCode: 'RDEP',
    };
    const eventMock = {
      originalEvent: {
        isTrusted: true,
        preventDefault: () => true,
      },
      item: {
        label: 'RDE Parameters',
        styleClass: 'p-submenu-dropdown-item',
      },
    };
    service.openRemoteDataEntryParameterLookup(functionMock, eventMock);
    expect(rdeParameterLookup).toHaveBeenCalled();
  });

  it('should open user defined lookup', () => {
    type UICMFunction = FunctionListItem & CMFunction;
    const service: MenuService = TestBed.inject(MenuService);
    const openUserFieldDefinitionLookup = spyOn(service, 'openUserFieldDefinitionLookup').and.callThrough();
    const mockArgs: UICMFunction = {
      ClickAction: 'openUserFieldDefinitionLookup',
      DisplayCode: 'ESD',
      DisplayName: 'User Fields Definition',
      FunctionCode: 'ESD',
      LookupOptions: { LookupTitle: 'User Fields Definition' },
    };
    service.openUserFieldDefinitionLookup(mockArgs);
    expect(openUserFieldDefinitionLookup).toHaveBeenCalled();
  });
});
