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
import { tick } from '@angular/core/testing';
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
  mockAuthenticationService = jasmine.createSpyObj<AuthenticationService>(['getUser']);
  // mockUserService = jasmine.createSpyObj<UserService>(['getUsersWithActiveLogin', 'getCurrentUser']);
  // mocksurveyTimeZoneDateFormatDataService = jasmine.createSpyObj<SurveyTimeZoneDateFormatDataService>(['transformDateTimeFormat', 'getTimezone', 'datesTransformUTC']);
  // mockReminderMetadataService = jasmine.createSpyObj<ReminderMetadataService>(['getRecipients']);
  // mockActivatedRoute = jasmine.createSpyObj<ActivatedRoute>(['parent']);
  // mockSurveyVersionService = jasmine.createSpyObj<SurveyVersionService>(['getSurveyVersionDetails', 'updateSurveyVersionDetails']);
  // mockPermissionsService = jasmine.createSpyObj<PermissionsService>(['getEntityPermissions']);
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
    createComponent();

  });
  describe('#Constructor', () => {
    it('should be created', () => {
      expect(component).toBeTruthy();
    });
  });

  describe('#ngOninit', () => {

    // it(`userdata`, () => {
    //   const user = mockAuthenticationService.getUser.and.returnValue(testData.midasUser);
    //   expect(mockAuthenticationService.getUser()).toHaveBeenCalled();
    // })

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
});
