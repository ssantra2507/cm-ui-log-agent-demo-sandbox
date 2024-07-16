import { TestBed } from '@angular/core/testing';

import { UserFieldDefinitionService } from './user-field-definition.service';
import { FocusService as ApiFocusService } from 'projects/cm-midas-api';
import { HttpClientTestingModule } from '@angular/common/http/testing';

describe('UserFieldDefinitionService', () => {
  let service: UserFieldDefinitionService;
  let apiFocusService: ApiFocusService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ApiFocusService]
    });
    service = TestBed.inject(UserFieldDefinitionService);
    apiFocusService = TestBed.inject(ApiFocusService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

    describe(`getUserFieldDefinitionList`, () => {
    it(`should get User field definition`, () => {
      // Arrange
      const userFieldDefinitionSpy = spyOn(apiFocusService, 'getUserFieldDefinitionList').and.callThrough();

      // Act
      service.getUserFieldDefinitionList();

      // Assert
      expect(userFieldDefinitionSpy).toHaveBeenCalled();
    });
  });
});
