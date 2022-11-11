import { HttpClient } from '@angular/common/http';
import { inject, TestBed } from '@angular/core/testing';

import { UserFieldItemsService } from './user-field-items.service';

describe('UserFieldItemsService', () => {
  let service: UserFieldItemsService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(UserFieldItemsService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  xdescribe(`getUserFieldItems`, () => {
    it(`should return user field definition items`, inject([HttpClient], (http:HttpClient) => {
      // Arrange
      let result;

      // Act
      service.getUserFieldItems().subscribe(response => {
        result = response;
      });

      // Assert
      expect(result).not.toBeNull();
    }));
  });
});
