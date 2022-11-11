import { HttpClient } from '@angular/common/http';
import { inject, TestBed } from '@angular/core/testing';

import { UserFieldDefinitionService } from './user-field-definition.service';

describe('UserFieldDefinitionService', () => {
  let service: UserFieldDefinitionService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(UserFieldDefinitionService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  xdescribe(`getUserFieldDefinitionList`, () => {
    it(`should return user field definition items`, inject([HttpClient], (http: HttpClient) => {
      // Arrange
      let result;

      // Act
      service.getUserFieldDefinitionList().subscribe((response) => {
        result = response;
      });

      // Assert
      expect(result).not.toBeNull();
    }));
  });
});
