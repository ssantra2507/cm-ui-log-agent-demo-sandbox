import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserFieldsDefinitionComponent } from './user-fields-definition.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { HelpService } from 'src/cm-help/service/help.service';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { ToastrModule } from 'ngx-toastr';

import { FocusService } from 'projects/cm-midas-api';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
  FocusService as ApiFocusService,
  HelpService as ApiHelpService
} from 'projects/cm-midas-api';
import { UserFieldDefinitionService } from 'src/cm-services/user-field-definition/user-field-definition.service';
import { of } from 'rxjs';

describe('UserFieldsDefinitionComponent', () => {
  let component: UserFieldsDefinitionComponent;
  let fixture: ComponentFixture<UserFieldsDefinitionComponent>;
  let userFieldDefinitionService: UserFieldDefinitionService;
  let helpService: HelpService;
  let modalRef: BsModalRef;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        })
      ],
      declarations: [UserFieldsDefinitionComponent],
      providers: [
        FocusService, 
        ApiHomeService, 
        ApiCoreService, 
        ApiAuthService, 
        ApiFocusService, 
        HelpService, 
        BsModalRef,
        PositioningService,
        BsModalService,
        ApiHelpService,
        ComponentLoaderFactory
      ]
    });
    userFieldDefinitionService = TestBed.inject(UserFieldDefinitionService);
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(UserFieldsDefinitionComponent);
    component = fixture.componentInstance;
    helpService = TestBed.get(HelpService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnInit`, () => {
    it('should call getUserFieldDefinitionList', () => {
      // Arrange
      const focusServiceSpy = spyOn(userFieldDefinitionService, 'getUserFieldDefinitionList').and.callThrough();
      // Act
      component.ngOnInit();
      // Assert
      expect(focusServiceSpy).toHaveBeenCalled();
    });

    it('should return user field definition list', () => {
      // Arrange
      const userFieldItemsMock = {
        "UserFieldItems": [
          {
            "Name": "RISK MANAGEMENT USER FIELDS",
            "OID": 102,
            "StandardFileNumber": 19011
          }]
        }
        spyOn(userFieldDefinitionService, 'getUserFieldDefinitionList').and.returnValue(of(userFieldItemsMock));
      // Act
      component.ngOnInit();
      // Assert
      expect(component.userFieldItems).toBeDefined();
      expect(component.userFieldItems).toEqual(userFieldItemsMock.UserFieldItems)
      ;
    });
  });

  describe(`loadHelpDocument`, () => {
    it(`should load help document`, () => {
      // Arrange
      const helpSpy = spyOn(helpService, 'loadHelpDocument').and.callFake(() => null);
      // Act
      component.loadHelpDocument();
      // Assert
      expect(helpSpy).toHaveBeenCalled();
    });
  });

  describe(`close`, () => {
    it(`should close modal`, () => {
      // Arrange
      component.modalRef = new BsModalRef();
      const closeSpy = spyOn(component.modalRef, 'hide').and.callThrough();
      // Act
      component.close();
      // Assert
      expect(closeSpy).toHaveBeenCalled();
    });
  });
});
