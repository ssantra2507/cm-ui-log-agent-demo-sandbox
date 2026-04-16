import { TestBed } from '@angular/core/testing';
import { UserFieldDefinitionService } from './user-field-definition.service';
import { FocusService as ApiFocusService } from 'projects/cm-midas-api';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { ListOfUserFieldItems } from 'projects/cm-midas-api';

describe('UserFieldDefinitionService', () => {
  let service: UserFieldDefinitionService;
  let apiFocusService: ApiFocusService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ApiFocusService],
    });
    service = TestBed.inject(UserFieldDefinitionService);
    apiFocusService = TestBed.inject(ApiFocusService);
  });

  it('should be created and inject ApiFocusService', () => {
    expect(service).toBeTruthy();
    expect(service['apiFocusService']).toBeTruthy();
  });

  describe('getUserFieldDefinitionList', () => {
    it('should delegate to ApiFocusService.getUserFieldDefinitionList and return its observable', () => {
      const mockResponse: ListOfUserFieldItems = {
        UserFieldItems: [{ FieldName: 'TestField' } as any],
      };
      const spy = spyOn(apiFocusService, 'getUserFieldDefinitionList').and.returnValue(of(mockResponse) as any);

      const result$ = service.getUserFieldDefinitionList();

      expect(spy).toHaveBeenCalledTimes(1);
      result$.subscribe((data) => {
        expect(data).toEqual(mockResponse);
        expect(data.UserFieldItems.length).toBe(1);
      });
    });
  });
});
