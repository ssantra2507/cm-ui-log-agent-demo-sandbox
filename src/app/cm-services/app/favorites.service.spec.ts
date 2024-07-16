import { TestBed } from '@angular/core/testing';

import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FavoritesService } from 'src/app/cm-services/public-api';
import { HttpClient } from '@angular/common/http';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
  FocusService as ApiFocusService,
} from 'projects/cm-midas-api';

describe('FavoritesService', () => {
  let service: FavoritesService;
  let http: HttpClient;
  let apiHomeService: ApiHomeService;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ApiHomeService],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(FavoritesService);
    http = TestBed.inject(HttpClient);
    apiHomeService = TestBed.inject(ApiHomeService);
  });

  it('should be created', () => {
    const service: FavoritesService = TestBed.inject(FavoritesService);
    expect(service).toBeTruthy();
  });

  describe(`getFavoriteText`, () => {
    it(`should return given text if no focus`, () => {
      // Arrange
      const string = 'test';
      const functionCode = 'RE';

      // Assert
      expect(service.getFavoriteText(string, functionCode)).toEqual('test');
    });

    it(`should return transformed text for non-specific focus`, () => {
      // Arrange
      const string = 'test';
      const functionCode = 'FEE';

      // Assert
      expect(service.getFavoriteText(string, functionCode)).toEqual('Focus Entry');
    });

    it(`should return transformed text for specific focus`, () => {
      // Arrange
      const string = 'test';
      const functionCode = 'FEE';
      const focusName = 'test';

      // Assert
      expect(service.getFavoriteText(string, functionCode, focusName)).toEqual('Focus Entry - test');
    });
  });

  describe(`getFocusText`, () => {
    it(`should get focus text`, () => {
      // Arrange
      const functionItem = {
        Focus: {
          OID: 1,
          Name: 'test',
        },
      };

      // Assert
      expect(service.getFocusText(functionItem)).toEqual('test');
    });

    it(`should return empty string if no Focus`, () => {
      // Arrange
      const functionItem = {};

      // Assert
      expect(service.getFocusText(functionItem)).toEqual('');
    });
  });
});
