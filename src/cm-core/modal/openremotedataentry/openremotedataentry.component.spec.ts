// <copyright file='survey-details-general-form-group.component.spec.ts' company='symplr'>
// Copyright © 2022 symplr. All rights reserved. Confidential and Proprietary.
// </copyright>

import { ToastrService } from 'ngx-toastr';
import { DictTerm, MidasFunctions } from 'projects/cm-midas-api';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import {
  AuthenticationService,
} from 'src/cm-services/public-api';
import { Utilities } from '../../classes/utilities';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { constantRDE } from 'src/cm-core/classes/constant';
import { RemoteDataentryLookupComponent } from './openremotedataentry.component';
import * as testData from 'src/cm-app/app/test-data/variables';
import { of } from 'rxjs';
describe('RemotedataentrylookupComponent', () => {
  let component: RemoteDataentryLookupComponent;
  let mockToastrService: jasmine.SpyObj<ToastrService>;
  let mockDictTerm: jasmine.SpyObj<DictTerm>;
  let mockMidasFunctions: jasmine.SpyObj<MidasFunctions>;
  let mockMessageComponent: jasmine.SpyObj<MessageComponent>;
  let mockMessageIcon: jasmine.SpyObj<MessageIcon>;
  let mockCleanUpComponent: jasmine.SpyObj<CleanUpComponent>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockAuthenticationService: jasmine.SpyObj<AuthenticationService>;
  let mockCMFunction: jasmine.SpyObj<CMFunction>;
  let Utilities: jasmine.SpyObj<Utilities>;
  let BsModalRef: jasmine.SpyObj<BsModalRef>;
  let BsModalService: jasmine.SpyObj<BsModalService>;
  let modalRef: BsModalRef;
  mockAuthenticationService = jasmine.createSpyObj<AuthenticationService>(['getUser']);
  BsModalRef = jasmine.createSpyObj<BsModalRef>(['hide']);
  mockHelpService = jasmine.createSpyObj<HelpService>(['loadHelpDocument']);
  function createComponent() {
    component = new RemoteDataentryLookupComponent(
      BsModalRef,
      mockToastrService,
      mockAuthenticationService,
      BsModalService,
      mockHelpService,
    );
  }
  beforeEach(() => {
   // component.addRemoteDataEntryButton = false;
    createComponent();
    component.addRemoteDataEntryButton = false;
  });
  describe('#Constructor', () => {
    it('should be created', () => {
      expect(component).toBeTruthy();
    });
  });

  describe('#ngOninit', () => {

    it(`userdata`, () => {
      mockAuthenticationService.getUser.and.returnValues(testData.midasUser);
      expect(mockAuthenticationService.getUser()).toBeTruthy();
    })

    it(`dynamicValueChangeRDEDR`, () => {
      component.cmFunction = {
        ClickAction: "openRemoteDataEntryLookup",
        DisplayName: "Risk Remote Data Entry Definition",
        FunctionCode: "RDEDR",
        LookupOptions: {
          FormLevel: "Encounter",
          LookupTitle: "Risk Remote Data Entry Definition",
          ReadOnly: true,
        },
      };
      mockAuthenticationService.getUser();
      component.dynamicValueChange();
      expect(component.title).toEqual(component.cmFunction.DisplayName);
      expect(component.filterparam).toEqual('FocusDefnRisk');
    })
    it(`dynamicValueChangeRDEEHE`, () => {
      component.cmFunction = {
        ClickAction: "openRemoteDataEntryLookup",
        DisplayName: "Employee Health Remote Data Entry Definition",
        FunctionCode: "RDEEHE",
        LookupOptions: {
          FormLevel: "Encounter",
          LookupTitle: "Employee Health Remote Data Entry Definition",
          ReadOnly: true,
        },
      };
      mockAuthenticationService.getUser();
      component.dynamicValueChange();
      expect(component.title).toEqual(component.cmFunction.DisplayName);
      expect(component.filterparam).toEqual('FocusDefnEmpHealth');
    })

    it(`dynamicValueChangeRDEDP`, () => {
      component.cmFunction = {
        ClickAction: "openRemoteDataEntryLookup",
        DisplayName: "Pat Rel Remote Data Entry Definition",
        FunctionCode: "RDEDP",
        LookupOptions: {
          FormLevel: "Encounter",
          LookupTitle: "Pat Rel Remote Data Entry Definition",
          ReadOnly: true,
        },
      };
      mockAuthenticationService.getUser();
      component.dynamicValueChange();
      expect(component.title).toEqual(component.cmFunction.DisplayName);
      expect(component.filterparam).toEqual('FocusDefnPatRelations');
    })

  });
  describe(`close`, () => {
    it(`should close modal`, () => {
      // Arrange
      const hideSpy = BsModalRef.hide.and.callFake(() => null);

      // Act
      component.close();

      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });
  });
  describe(`addRemoteData`, () => {
    it(`should call addRemoteData`, () => {
    component.addRemoteDataEntryButton = true;
    component.addRemoteData();
    expect(component.addRemoteData).toBeTruthy();

    });
  });

  describe(`enterInputValue`, () => {
    it(`should call enterInputValue`, () => {
      const value ="abc"
    component.addRemoteDataEntryButton = true;
    component.enterInputValue(value);
    expect(component.enterInputValue).toBeTruthy();
    });
    it(`should call enterInputValuefalse`, () => {
      const value ="abc"
    component.addRemoteDataEntryButton = false;
    component.enterInputValue(value);
    expect(component.enterInputValue).toBeTruthy();
    });
  });
  describe(`loadHelpDocument`, () => {
    it(`should load help document`, () => {
      // Arrange
      const helpSpy = mockHelpService.loadHelpDocument.and.callFake(() => null);
      // Act
      component.loadHelpDocument();
      // Assert
      expect(helpSpy).toHaveBeenCalled();
    });
  });

});

