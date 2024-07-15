import { TestBed } from '@angular/core/testing';
import { ModalModule } from 'ngx-bootstrap/modal';
import { DictionaryService } from 'src/app/cm-services/public-api';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { HttpClient } from '@angular/common/http';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { CoreService as ApiCoreService, AuthService as ApiAuthService, Dictionary } from 'projects/cm-midas-api';
import { of } from 'rxjs';

describe('DictionaryService', () => {
  let service: DictionaryService;
  let http: HttpClient;
  let apiCoreService: ApiCoreService;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        ModalModule.forRoot(),
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [ApiCoreService, ApiAuthService],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(DictionaryService);
    http = TestBed.inject(HttpClient);
    apiCoreService = TestBed.inject(ApiCoreService);
  });

  it('should be created', () => {
    const service: DictionaryService = TestBed.inject(DictionaryService);
    expect(service).toBeTruthy();
  });

  describe(`getBatch`, () => {
    it(`should get next`, () => {
      // Arrange
      const nextDictionaryPageSpy = spyOn(apiCoreService, 'nextDictionaryPage').and.callThrough();

      // Act
      service.getBatch('next', 1, 1);

      // Assert
      expect(nextDictionaryPageSpy).toHaveBeenCalled();
    });

    it(`should get previous`, () => {
      // Arrange
      const previousDictionaryPageSpy = spyOn(apiCoreService, 'previousDictionaryPage').and.callThrough();

      // Act
      service.getBatch('previous', 1, 1);

      // Assert
      expect(previousDictionaryPageSpy).toHaveBeenCalled();
    });

    it(`should get page`, () => {
      // Arrange
      const getDictionaryPageSpy = spyOn(apiCoreService, 'getDictionaryPage').and.callThrough();

      // Act
      service.getBatch('page', 1, 1);

      // Assert
      expect(getDictionaryPageSpy).toHaveBeenCalled();
    });

    it('should get autoAssigned code', () => {
      const autoAssignCodeSpy = spyOn(apiCoreService, 'nextDictionaryCode').and.callThrough();

      service.getAutoAssignCode(Dictionary.FocusRestriction105);

      expect(autoAssignCodeSpy).toHaveBeenCalled();
    });

    it('should cancel autoAssigned code', () => {
      const cancelAutoAssignCodeSpy = spyOn(apiCoreService, 'cancelDictionaryCode').and.callThrough();

      service.cancelAutoAssignCode(Dictionary.FocusRestriction105, '40');

      expect(cancelAutoAssignCodeSpy).toHaveBeenCalled();
    });

    it('should get if user has permission', () => {
      const permissionSpy = spyOn(apiCoreService, 'hasAddOrEditPermission').and.callThrough();

      service.hasAddOrEditPermission(Dictionary.FocusRestriction105);

      expect(permissionSpy).toHaveBeenCalled();
    });
  });
});
