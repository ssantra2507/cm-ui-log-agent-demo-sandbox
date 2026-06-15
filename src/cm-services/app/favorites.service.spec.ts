import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FavoritesService } from 'src/cm-services/public-api';
import { HomeService as ApiHomeService, FunctionListItem } from 'projects/cm-midas-api';
import { of } from 'rxjs';

describe('FavoritesService', () => {
  let service: FavoritesService;
  let apiHomeService: ApiHomeService;

  const mockHomeService = {
    setFavorites: jasmine.createSpy('setFavorites').and.returnValue(of({ Items: [] })),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        { provide: ApiHomeService, useValue: mockHomeService },
      ],
    });

    service = TestBed.inject(FavoritesService);
    apiHomeService = TestBed.inject(ApiHomeService);
    mockHomeService.setFavorites.calls.reset();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('userFavoritesSet', () => {
    it('should call setFavorites with default null items when no parameters provided', () => {
      service.userFavoritesSet().subscribe();

      expect(mockHomeService.setFavorites).toHaveBeenCalledWith({
        Facility: {},
        Items: null,
        WorklistRule: '',
      });
    });

    it('should call setFavorites with provided items array', () => {
      const items: Array<FunctionListItem> = [
        { FunctionCode: 'RE', ButtonText: 'Registration' } as FunctionListItem,
        { FunctionCode: 'FEE', ButtonText: 'Focus Entry' } as FunctionListItem,
      ];

      service.userFavoritesSet(items).subscribe();

      expect(mockHomeService.setFavorites).toHaveBeenCalledWith({
        Facility: {},
        Items: items,
        WorklistRule: '',
      });
    });

    it('should return an Observable from apiHomeService.setFavorites', () => {
      const result = service.userFavoritesSet();
      expect(result).toBeDefined();
      result.subscribe((res) => {
        expect(res).toEqual({ Items: [] } as any);
      });
    });
  });

  describe('isFocusFunction', () => {
    it('should return true for FEE', () => {
      expect(service.isFocusFunction('FEE')).toBeTrue();
    });

    it('should return true for FPE', () => {
      expect(service.isFocusFunction('FPE')).toBeTrue();
    });

    it('should return true for FPRE', () => {
      expect(service.isFocusFunction('FPRE')).toBeTrue();
    });

    it('should return true for FCI', () => {
      expect(service.isFocusFunction('FCI')).toBeTrue();
    });

    it('should return true for FPRI', () => {
      expect(service.isFocusFunction('FPRI')).toBeTrue();
    });

    it('should return false for non-focus function code', () => {
      expect(service.isFocusFunction('RE')).toBeFalse();
    });

    it('should return false for empty string', () => {
      expect(service.isFocusFunction('')).toBeFalse();
    });

    it('should return false for a random code', () => {
      expect(service.isFocusFunction('ABC')).toBeFalse();
    });
  });

  describe('getFocusName', () => {
    it('should return focus name when Focus.Name exists', () => {
      const functionItem = {
        Focus: { OID: 1, Name: 'TestFocus' },
      } as FunctionListItem;

      expect(service.getFocusName(functionItem)).toEqual('TestFocus');
    });

    it('should return empty string when Focus is undefined', () => {
      const functionItem = {} as FunctionListItem;
      expect(service.getFocusName(functionItem)).toEqual('');
    });

    it('should return empty string when functionItem is null', () => {
      expect(service.getFocusName(null)).toEqual('');
    });

    it('should return empty string when functionItem is undefined', () => {
      expect(service.getFocusName(undefined)).toEqual('');
    });

    it('should return empty string when Focus.Name is empty', () => {
      const functionItem = {
        Focus: { OID: 1, Name: '' },
      } as FunctionListItem;

      expect(service.getFocusName(functionItem)).toEqual('');
    });
  });

  describe('getFavoriteText', () => {
    it('should return buttonText for non-focus function code with no focusName', () => {
      expect(service.getFavoriteText('Registration', 'RE' as any)).toEqual('Registration');
    });

    it('should return "Focus Study" for focus function code with no focusName', () => {
      expect(service.getFavoriteText('Focus Entry', 'FEE' as any)).toEqual('Focus Study');
    });

    it('should return "Focus Study - <name>" for focus function code with focusName', () => {
      expect(service.getFavoriteText('Focus Entry', 'FEE' as any, 'Diabetes')).toEqual('Focus Study - Diabetes');
    });

    it('should return "Focus Study - <name>" for non-focus function code with focusName', () => {
      // When focusName is provided, it always overrides to "Focus Study - <name>"
      expect(service.getFavoriteText('Registration', 'RE' as any, 'Diabetes')).toEqual('Focus Study - Diabetes');
    });

    it('should return buttonText when focusName is empty string (default)', () => {
      expect(service.getFavoriteText('Case Management', 'CM' as any, '')).toEqual('Case Management');
    });
  });

  describe('getFocusText', () => {
    it('should replace " Entry" with " Study"', () => {
      expect(service.getFocusText('Focus Entry')).toEqual('Focus Study');
    });

    it('should replace " Inquiry" with " Study"', () => {
      expect(service.getFocusText('Focus Inquiry')).toEqual('Focus Study');
    });

    it('should remove " Level" from text', () => {
      expect(service.getFocusText('Focus Level')).toEqual('Focus');
    });

    it('should apply all replacements in sequence', () => {
      // A string with multiple matching patterns
      expect(service.getFocusText('Focus Entry Inquiry Level')).toEqual('Focus Study Study');
    });

    it('should return unchanged text when no patterns match', () => {
      expect(service.getFocusText('Some Other Text')).toEqual('Some Other Text');
    });

    it('should handle empty string', () => {
      expect(service.getFocusText('')).toEqual('');
    });
  });
});
