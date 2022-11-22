import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserFieldsDefinitionComponent } from './user-fields-definition.component';
import { FocusService } from 'projects/cm-midas-api';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
  FocusService as ApiFocusService,
} from 'projects/cm-midas-api';
import { UserFieldDefinitionService } from 'src/cm-services/user-field-definition/user-field-definition.service';

describe('UserFieldsDefinitionComponent', () => {
  let component: UserFieldsDefinitionComponent;
  let fixture: ComponentFixture<UserFieldsDefinitionComponent>;
  let userFieldDefinitionService: UserFieldDefinitionService;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      declarations: [UserFieldsDefinitionComponent],
      providers: [FocusService, ApiHomeService, ApiCoreService, ApiAuthService, ApiFocusService],
    });
    userFieldDefinitionService = TestBed.inject(UserFieldDefinitionService);
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(UserFieldsDefinitionComponent);
    component = fixture.componentInstance;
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
      expect(component.userFieldItems).toBeDefined();
    });
  });
});
