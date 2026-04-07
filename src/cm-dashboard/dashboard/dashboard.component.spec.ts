import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { DashboardComponent } from './dashboard.component';
import { DictionaryService } from 'src/cm-services/public-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;

  beforeEach(async () => {
    const dictionaryServiceSpy = jasmine.createSpyObj('DictionaryService', ['getDictionary']);

    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        { provide: DictionaryService, useValue: dictionaryServiceSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    dictionaryService = TestBed.inject(DictionaryService) as jasmine.SpyObj<DictionaryService>;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('setFacilityList', () => {
    it('should populate facilityList with mapped facility data', () => {
      const mockResponse = {
        Results: {
          Dict: [
            { OID: 1, DisplayValue: 'Facility A' },
            { OID: 2, DisplayValue: 'Facility B' },
            { OID: 3, DisplayValue: 'Facility C' }
          ]
        }
      };

      dictionaryService.getDictionary.and.returnValue(of(mockResponse));

      component.setFacilityList();

      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(
        DictionaryEnum.Facilities,
        {},
        false
      );
      expect(component.facilityList).toEqual([
        { key: 1, text: 'Facility A' },
        { key: 2, text: 'Facility B' },
        { key: 3, text: 'Facility C' }
      ]);
    });

    it('should not populate facilityList when response is null', () => {
      dictionaryService.getDictionary.and.returnValue(of(null));

      component.facilityList = [];
      component.setFacilityList();

      expect(component.facilityList).toEqual([]);
    });

    it('should not populate facilityList when response is undefined', () => {
      dictionaryService.getDictionary.and.returnValue(of(undefined));

      component.facilityList = [];
      component.setFacilityList();

      expect(component.facilityList).toEqual([]);
    });
  });
});
