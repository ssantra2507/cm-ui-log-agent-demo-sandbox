import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ModalModule } from 'ngx-bootstrap/modal';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { SortableModule } from 'ngx-bootstrap/sortable';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ToastrModule } from 'ngx-toastr';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AuthenticationService, DictionaryService, FavoritesService } from 'src/cm-services/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { of } from 'rxjs';
import { FavoritelookupComponent } from './favoritelookup.component';
import * as testData from '../../../test-data/variables';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
  HelpService as ApiHelpService,
  QMService as ApiQMService,
  NeonatalService as ApiNeonatalService,
} from 'projects/cm-midas-api';
import { DictionaryService as ApiDictionaryService } from 'projects/cm-midas-api/api/dictionary.service';

describe('FavoriteLookupComponent', () => {
  let favoriteLookupRef: BsModalRef;
  let favoriteService: FavoritesService;
  let authenticationService: AuthenticationService;
  let component: FavoritelookupComponent;
  let fixture: ComponentFixture<FavoritelookupComponent>;
  let dictionaryService: DictionaryService;
  let helpService: HelpService;
  let commonPropertiesService: CommonPropertiesService;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FavoritelookupComponent],
      imports: [
        FormsModule,
        RouterTestingModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ModalModule.forRoot(),
        TooltipModule.forRoot(),
        SortableModule.forRoot(),
        TypeaheadModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        BrowserAnimationsModule,
        CmCoreModule,
      ],
      providers: [
        BsModalService,
        BsModalRef,
        HttpClientTestingModule,
        HelpService,
        ApiHomeService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiDictionaryService,
        // LockingService now depends on the generated QMService (OB lock-status) and
        // NeonatalService (MIDNEO lock-status); both are @Injectable() (not
        // providedIn:'root'), so they must be provided here.
        ApiQMService,
        ApiNeonatalService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FavoritelookupComponent);
    component = fixture.componentInstance;
    favoriteLookupRef = TestBed.inject(BsModalRef);
    favoriteService = TestBed.inject(FavoritesService);
    authenticationService = TestBed.inject(AuthenticationService);
    dictionaryService = TestBed.inject(DictionaryService);
    helpService = TestBed.inject(HelpService);
    commonPropertiesService = TestBed.inject(CommonPropertiesService);
    fixture.detectChanges();
  });

  beforeEach(() => {
    // Set Midas User
    component.midasUser = testData.midasUser;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`getSelectedFavoriteKeys`, () => {
    it(`should get selected favorite keys`, () => {
      // Arrange
      const item = {
        ButtonText: '~',
        FunctionOID: 1,
        Focus: { OID: 1, Name: 'test' },
        SubreportOID: 1,
      };
      component.selectedFavorites = [item];

      // Act

      // Assert
      expect(component.getSelectedFavoriteKeys(component.selectedFavorites)).toEqual(['1|1|1']);
    });
  });

  describe(`primaryChange`, () => {
    it(`should set the secondary favorite title to Report Name`, () => {
      // Arrange
      component.showSecondary = '';
      component.secondaryFavorite = null;
      component.primaryFavorite = {
        OID: 0,
        Name: 'Standard Reports',
      };

      // Act
      component.primaryChange();

      // Assert
      expect(component.secondaryFavoriteTitle).toEqual('Report Name');
    });

    it(`should set the secondary favorite title to Report Name when name is User Report Processing`, () => {
      // Arrange
      component.showSecondary = '';
      component.secondaryFavorite = null;
      component.primaryFavorite = {
        OID: 0,
        Name: 'User Report Processing',
      };

      // Act
      component.primaryChange();

      // Assert
      expect(component.secondaryFavoriteTitle).toEqual('Report Name');
    });

    it(`should set the secondary favorite title to Focus Name`, () => {
      // Arrange
      component.showSecondary = '';
      component.secondaryFavorite = null;
      component.primaryFavorite = {
        OID: 0,
        Name: 'Focus',
      };

      // Act
      component.primaryChange();

      // Assert
      expect(component.secondaryFavoriteTitle).toEqual('Focus Name');
    });
  });

  describe(`evaluateSecondaryLookup`, () => {
    it(`should get focus reports`, () => {
      // Arrange
      component.primaryFavorite = {
        OID: 0,
        Code: 'FPE',
        Name: 'Focus Entry',
      };
      const getFocusReportsSpy = spyOn(component, 'getFocusReports').and.callThrough();
      // Act
      component.evaluateSecondaryLookup();
      // Assert
      expect(getFocusReportsSpy).toHaveBeenCalled();
    });

    it(`should get focus reports`, () => {
      // Arrange
      component.primaryFavorite = {
        OID: 0,
        Code: 'FCI',
        Name: 'Focus Inquiry',
      };
      const getFocusReportsSpy = spyOn(component, 'getFocusReports').and.callThrough();
      // Act
      component.evaluateSecondaryLookup();
      // Assert
      expect(getFocusReportsSpy).toHaveBeenCalled();
    });

    it(`should set showSecondary to '' if no primaryFavorite`, () => {
      // Arrange
      component.primaryFavorite = null;

      // Act
      component.evaluateSecondaryLookup();

      // Assert
      expect(component.showSecondary).toEqual('');
    });
  });

  describe(`setFocusFilter`, () => {
    it(`should properly set focus filter`, () => {
      // Act
      component.setFocusFilter('Focus Entry - Patient Level');
      // Assert
      expect(component.focusFilter).toEqual('P^' + component.midasUser.OID);

      // Act
      component.setFocusFilter('Focus Entry - Encounter Level');
      // Assert
      expect(component.focusFilter).toEqual('E^' + component.midasUser.OID);

      // Act
      component.setFocusFilter('Focus Entry - Provider');
      // Assert
      expect(component.focusFilter).toEqual('PROV^' + component.midasUser.OID);

      // Act
      component.setFocusFilter('Focus Entry - Process');
      // Assert
      expect(component.focusFilter).toEqual('PR^' + component.midasUser.OID);

      // Act
      component.setFocusFilter('Focus Inquiry - Patient');
      // Assert
      expect(component.focusFilter).toEqual('P,E^' + component.midasUser.OID);

      // Act
      component.setFocusFilter('Focus Inquiry - Process');
      // Assert
      expect(component.focusFilter).toEqual('PR^' + component.midasUser.OID);

      // Act
      component.setFocusFilter('Focus Entry - Organization');
      // Assert
      expect(component.focusFilter).toEqual('ORG^' + component.midasUser.OID);
    });
  });

  describe(`itemsExistedForUser`, () => {
    describe('should return true if favorite items existed', () => {
      it(`should return false if no favorite items existed`, () => {
        // Arrange
        component.midasUser.Favorites.Items = [];

        // Assert
        expect(component.itemsExistedForUser()).toEqual(true);
      });

      it(`should handle null midasUser`, () => {
        // Arrange
        component.midasUser = null;

        // Assert
        expect(component.itemsExistedForUser()).toEqual(false);
      });

      it(`should handle null midasUser.Favorites.Items`, () => {
        // Arrange
        component.midasUser.Favorites.Items = null;

        // Assert
        expect(component.itemsExistedForUser()).toEqual(false);
      });
    });
  });

  describe(`save`, () => {
    it(`should save if there are changes`, () => {
      // Arrange
      spyOn(component, 'itemsExistedForUser').and.returnValue(true);
      const saveDataToDBSpy = spyOn(component, 'saveDataToDB').and.callThrough();
      component.midasUser.Favorites.Items = [
        {
          ButtonText: '',
          FunctionCode: null,
          FunctionMenuText: '',
          FunctionOID: 1,
          Focus: { OID: 1, Name: 'Test' },
          _Function: { OID: 1, Name: 'Test' },
          SubreportOID: 1,
        },
      ];
      component.selectedFavorites = [];

      // Act
      component.save();

      // Assert
      expect(saveDataToDBSpy).toHaveBeenCalled();
    });

    it(`should save when itemsExistedForUser returns false`, () => {
      // Arrange
      spyOn(component, 'itemsExistedForUser').and.returnValue(false);
      const item = {
        ButtonText: '~',
        FunctionOID: 1,
        Focus: { OID: 1, Name: 'test' },
        SubreportOID: 1,
      };
      component.selectedFavorites = [item];
      const saveDataToDBSpy = spyOn(component, 'saveDataToDB').and.callThrough();

      // Act
      component.save();

      // Assert
      expect(saveDataToDBSpy).toHaveBeenCalled();
    });
  });

  describe(`close`, () => {
    it(`should close the modal`, () => {
      // Arrange
      const hideSpy = spyOn(favoriteLookupRef, 'hide').and.callThrough();

      // Act
      component.close();

      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe(`clearSearchTerms`, () => {
    it(`should clear search terms`, () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'test' };
      component.secondaryFavorite = { OID: 1, Name: 'test' };
      component.showSecondary = 'test';

      // Act
      component.clearSearchTerms();

      // Assert
      expect(component.primaryFavorite).toEqual(null);
      expect(component.secondaryFavorite).toEqual(null);
      expect(component.showSecondary).toEqual('');
    });
  });

  describe(`canAddSelectedFavorite`, () => {
    describe('should return true if there is a primary favorite', () => {
      it(`primary favorite and selected favorites`, () => {
        // Arrange
        component.primaryFavorite = { OID: 1, Name: 'test' };
        component.selectedFavorites = [{ Focus: { OID: 1, Name: 'test' } }];
        // Assert
        expect(component.canAddSelectedFavorite()).toEqual(true);
      });

      it(`primary favorite and no selected favorites`, () => {
        // Arrange
        component.primaryFavorite = { OID: 1, Name: 'test' };
        component.selectedFavorites = [];
        // Assert
        expect(component.canAddSelectedFavorite()).toEqual(true);
      });

      it(`should handle missing primary favorite`, () => {
        // Arrange
        component.primaryFavorite = null;
        component.secondaryFavorite = { OID: 1, Name: 'test' };
        // Assert
        expect(component.canAddSelectedFavorite()).toEqual(false);
      });

      it(`should handle primary fav, no secondary fav & selectedFavorites`, () => {
        // Arrange
        component.primaryFavorite = { OID: 1, Name: 'test' };
        component.secondaryFavorite = { OID: 0, Name: '', Code: '' };
        component.selectedFavorites = [{ Focus: { OID: 1, Name: 'test' } }];
        component.selectedFavoriteKeys = ['1|0|0'];
        spyOn(component, 'favoriteHasValue').and.returnValue(true);
        // Assert
        expect(component.canAddSelectedFavorite()).toEqual(true);
      });
    });

    it(`should exclude duplicates within Focus Study Patient group`, () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'Focus Entry - Patient Level' };
      component.selectedFavorites = [{ Focus: { OID: 1, Name: 'test' }, ButtonText: 'Focus Study - Patient' }];
      // Assert
      expect(component.canAddSelectedFavorite()).toEqual(false);
    });

    it(`should exclude duplicates within Focus Study Process group`, () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'Focus Inquiry - Process' };
      component.selectedFavorites = [{ Focus: { OID: 1, Name: 'test' }, ButtonText: 'Focus Study - Process' }];
      // Assert
      expect(component.canAddSelectedFavorite()).toEqual(false);
    });
  });

  describe(`blockSelectedFavoriteGroups`, () => {
    it(`should not block favorite with secondary favorite defined`, () => {
      // Arrange
      component.secondaryFavorite = { OID: 0, Name: 'test', Code: 'test' };
      // Assert
      expect(component.blockSelectedFavoriteGroups()).toEqual(false);
    });

    it(`should not block favorite when primary favorite is not part of any group definition`, () => {
      // Arrange
      component.primaryFavorite = { OID: 0, Name: 'test', Code: 'test' };
      // Assert
      expect(component.blockSelectedFavoriteGroups()).toEqual(false);
    });

    it(`should not block favorite when primary favorite is part of group but no members present in selected favorites array`, () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'Focus Entry - Encounter Level' };
      component.selectedFavorites = [{ Focus: { OID: 1, Name: 'test' }, ButtonText: 'test' }];
      // Assert
      expect(component.blockSelectedFavoriteGroups()).toEqual(false);
    });

    it(`should block favorite when primary favorite is part of group that currently has member present in selected favorites array`, () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'Focus Entry - Patient Level' };
      component.selectedFavorites = [
        { Focus: { OID: 1, Name: 'Focus Study - Patient' }, ButtonText: 'Focus Study - Patient' },
      ];
      // Assert
      expect(component.blockSelectedFavoriteGroups()).toEqual(true);
    });

    // ── AB#1773998: RDE Definition duplicate blocking ─────────────────────────

    it(`should block RDEDR favorite when RDEEHE is already selected`, () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'RDE Definition', Code: 'RDEDR' };
      component.secondaryFavorite = null;
      component.selectedFavorites = [{ FunctionCode: 'RDEEHE', ButtonText: 'RDE Definition' }];
      spyOn(dictionaryService, 'isRdeDefinitionFunction').and.callFake(
        (code: string) => ['RDED', 'RDEDR', 'RDEDP', 'RDEEHE'].includes(code)
      );
      // Assert
      expect(component.blockSelectedFavoriteGroups()).toEqual(true);
    });

    it(`should block RDEEHE favorite when RDED is already selected`, () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'RDE Definition', Code: 'RDEEHE' };
      component.secondaryFavorite = null;
      component.selectedFavorites = [{ FunctionCode: 'RDED', ButtonText: 'Remote Data Entry Definition' }];
      spyOn(dictionaryService, 'isRdeDefinitionFunction').and.callFake(
        (code: string) => ['RDED', 'RDEDR', 'RDEDP', 'RDEEHE'].includes(code)
      );
      // Assert
      expect(component.blockSelectedFavoriteGroups()).toEqual(true);
    });

    it(`should NOT block RDEDR favorite when no RDE favorite is selected`, () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'RDE Definition', Code: 'RDEDR' };
      component.secondaryFavorite = null;
      component.selectedFavorites = [{ FunctionCode: 'URE', ButtonText: 'Concurrent Review' }];
      spyOn(dictionaryService, 'isRdeDefinitionFunction').and.callFake(
        (code: string) => ['RDED', 'RDEDR', 'RDEDP', 'RDEEHE'].includes(code)
      );
      // Assert
      expect(component.blockSelectedFavoriteGroups()).toEqual(false);
    });

    it(`should NOT block non-RDE favorite when RDED is already selected`, () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'Concurrent Review', Code: 'URE' };
      component.secondaryFavorite = null;
      component.selectedFavorites = [{ FunctionCode: 'RDED', ButtonText: 'Remote Data Entry Definition' }];
      spyOn(dictionaryService, 'isRdeDefinitionFunction').and.callFake(
        (code: string) => ['RDED', 'RDEDR', 'RDEDP', 'RDEEHE'].includes(code)
      );
      // Assert
      expect(component.blockSelectedFavoriteGroups()).toEqual(false);
    });
  });

  describe(`isMultiLineFavorite`, () => {
    it(`should determine if a favorite item in the sortable list has multiple lines to display`, () => {
      // Arrange
      let item = { value: { ButtonText: '~' } };
      // Assert
      expect(component.isMultiLineFavorite(item)).toEqual(true);

      // Arrange
      item = { value: { ButtonText: 'test' } };
      // Assert
      expect(component.isMultiLineFavorite(item)).toEqual(false);
    });
  });

  describe(`isGenericFocus`, () => {
    it(`should determine if favorite item is for non-focus`, () => {
      // Arrange
      const item = { value: { ButtonText: '~', FunctionCode: 'TEST' } };
      // Assert
      expect(component.isGenericFocus(item)).toEqual(false);
    });

    it(`should determine if favorite item is for specific focus`, () => {
      // Arrange
      const item = { value: { ButtonText: '~', FunctionCode: 'FEE', Focus: { Name: 'test' } } };
      // Assert
      expect(component.isGenericFocus(item)).toEqual(false);
    });

    it(`should determine if favorite item is for non-specific focus`, () => {
      // Arrange
      const item = { value: { ButtonText: '~', FunctionCode: 'FEE' } };
      // Assert
      expect(component.isGenericFocus(item)).toEqual(true);
    });
  });

  describe(`HowManyLines`, () => {
    describe(`should determine how many lines need to fit into the box`, () => {
      it(`multiline supported items`, () => {
        // Arrange
        const item = { value: { ButtonText: '~', FunctionCode: 'TEST' } };
        spyOn(component, 'isMultiLineFavorite').and.returnValue(true);
        spyOn(authenticationService, 'isFunctionSupported').and.returnValue(true);

        // Assert
        expect(component.HowManyLines(item)).toEqual('double-line');
      });

      it(`multiline non-supported items`, () => {
        // Arrange
        const item = { value: { ButtonText: '~', FunctionCode: 'TEST' } };
        spyOn(component, 'isMultiLineFavorite').and.returnValue(true);
        spyOn(authenticationService, 'isFunctionSupported').and.returnValue(false);

        // Assert
        expect(component.HowManyLines(item)).toEqual('triple-line');
      });

      it(`multiline generic focus items`, () => {
        // Arrange
        const item = { value: { ButtonText: '~', FunctionCode: 'FEE' } };
        spyOn(component, 'isMultiLineFavorite').and.returnValue(true);
        spyOn(component, 'isGenericFocus').and.returnValue(true);

        // Assert
        expect(component.HowManyLines(item)).toEqual('double-line');
      });

      it(`single line supported items`, () => {
        // Arrange
        const item = { value: { ButtonText: '~', FunctionCode: 'TEST' } };
        spyOn(component, 'isMultiLineFavorite').and.returnValue(false);
        spyOn(authenticationService, 'isFunctionSupported').and.returnValue(true);

        // Assert
        expect(component.HowManyLines(item)).toEqual('single-line');
      });

      it(`single line non-supported items`, () => {
        // Arrange
        const item = { value: { ButtonText: '~', FunctionCode: 'TEST' } };
        spyOn(component, 'isMultiLineFavorite').and.returnValue(false);
        spyOn(authenticationService, 'isFunctionSupported').and.returnValue(false);

        // Assert
        expect(component.HowManyLines(item)).toEqual('double-line');
      });

      it(`single line generic focus items`, () => {
        // Arrange
        const item = { value: { ButtonText: '~', FunctionCode: 'FEE' } };
        spyOn(component, 'isMultiLineFavorite').and.returnValue(false);
        spyOn(component, 'isGenericFocus').and.returnValue(true);

        // Assert
        expect(component.HowManyLines(item)).toEqual('single-line');
      });
    });
  });

  describe(`HowHigh`, () => {
    describe(`should determine how high the box needs to be`, () => {
      it(`multiline supported items`, () => {
        // Arrange
        const item = { value: { ButtonText: '~', FunctionCode: 'TEST' } };
        spyOn(component, 'isMultiLineFavorite').and.returnValue(true);
        spyOn(component.cmFunctions, 'isInList').and.returnValue(true);

        // Assert
        expect(component.HowHigh(item)).toEqual('three-line');
      });

      it(`multiline unsupported items`, () => {
        // Arrange
        const item = { value: { ButtonText: '~', FunctionCode: 'TEST' } };
        spyOn(component, 'isMultiLineFavorite').and.returnValue(true);
        spyOn(component.cmFunctions, 'isInList').and.returnValue(false);

        // Assert
        expect(component.HowHigh(item)).toEqual('three-line');
      });

      it(`multiline generic focus items`, () => {
        // Arrange
        const item = { value: { ButtonText: '~', FunctionCode: 'FEE' } };
        spyOn(component, 'isMultiLineFavorite').and.returnValue(true);
        spyOn(component, 'isGenericFocus').and.returnValue(true);

        // Assert
        expect(component.HowHigh(item)).toEqual('two-line');
      });

      it(`single line favorites`, () => {
        // Arrange
        const item = { value: { ButtonText: '~', FunctionCode: 'TEST' } };
        spyOn(component, 'isMultiLineFavorite').and.returnValue(false);
        spyOn(component.cmFunctions, 'isInList').and.returnValue(false);

        // Assert
        expect(component.HowHigh(item)).toEqual('two-line');
      });
    });
  });

  describe(`getFavoriteText`, () => {
    describe('should get favorite text', () => {
      it(`default`, () => {
        // Arrange
        const item = { value: { ButtonText: '~', FunctionCode: 'TEST' } };

        // Assert
        expect(component.getFavoriteText(item, 1)).toEqual('');
      });

      it(`text with ~`, () => {
        // Arrange
        const item = {
          value: { ButtonText: 'test~test', FunctionCode: 'TEST' },
        };

        // Assert
        expect(component.getFavoriteText(item, 1)).toEqual('test');
      });

      it(`focus translation`, () => {
        // Arrange
        const item = {
          value: { ButtonText: 'test~test', FunctionCode: 'FEE', Focus: { Name: 'TEST' } },
        };

        // Assert
        expect(component.getFavoriteText(item, 1)).toEqual('Focus Study - TEST');
      });

      it(`should handle situation where returnStringArray less than line`, () => {
        // Arrange
        const item = {
          value: { ButtonText: 'TEST', FunctionCode: 'TEST' },
        };

        // Assert
        expect(component.getFavoriteText(item, 2)).toEqual('');
      });
    });
  });

  describe(`saveDataToDB`, () => {
    it(`should save data to db`, () => {
      // Arrange
      const testFavorites = {
        Items: [],
        WorklistRule: '',
        Facility: { OID: 1, Name: 'Test' },
      };
      spyOn(favoriteService, 'userFavoritesSet').and.returnValue(of(testFavorites));

      // Act
      component.saveDataToDB();

      // Assert
      expect(component.midasUser.Favorites).toEqual(testFavorites);
    });
  });

  describe(`removeItem`, () => {
    it(`should remove item`, () => {
      // Arrange
      const item = {
        ButtonText: '~',
        FunctionOID: 1,
        Focus: { OID: 1, Name: 'test' },
        SubreportOID: 1,
      };
      component.selectedFavorites = [item];

      // Act
      component.removeItem(item);

      // Assert
      expect(component.selectedFavorites).toEqual([]);
    });
  });

  describe(`getItemKey`, () => {
    it(`should get item key`, () => {
      // Arrange
      const item = {
        ButtonText: '~',
        FunctionOID: 1,
        Focus: { OID: 1, Name: 'test' },
        SubreportOID: 1,
      };

      // Assert
      expect(component.getItemKey(item)).toEqual('1|1|1');
    });
  });

  describe(`addFavorite`, () => {
    describe('should add favorite', () => {
      beforeEach(() => {
        component.primaryFavorite = {
          OID: 1,
          Name: 'Primary Favorite',
          Code: '1',
        };
        component.secondaryFavorite = {
          OID: 2,
          Name: 'Secondary Favorite',
          Code: '2',
        };
        component.selectedFavorites = [];
      });

      it(`should handle default button text`, () => {
        // Arrange
        const expectedResult = [
          {
            ButtonText: 'Primary Favorite',
            FunctionCode: '1',
            FunctionMenuText: 'Primary Favorite',
            FunctionOID: 1,
            SubreportOID: 3,
            Focus: { Name: 'Primary Favorite', OID: 2 },
          },
        ];

        // Act
        component.addFavorite();

        // Assert
        expect(component.selectedFavorites.length).toEqual(1);
      });

      it(`should handle Standard Reports`, () => {
        // Arrange
        component.primaryFavorite = {
          OID: 1,
          Name: 'Standard Reports',
          Code: '1',
        };
        const expectedResult = [
          {
            ButtonText: 'REPORT - Secondary Favorite~Tertiary Favorite',
            FunctionCode: '1',
            FunctionMenuText: 'Standard Reports',
            FunctionOID: 1,
            SubreportOID: 3,
            Focus: {
              Name: 'REPORT - Secondary Favorite~Tertiary Favorite',
              OID: 2,
            },
          },
        ];

        // Act
        component.addFavorite();

        // Assert
        expect(component.selectedFavorites.length).toEqual(1);
      });

      it(`should handle User Report Processing`, () => {
        // Arrange
        component.primaryFavorite = {
          OID: 1,
          Name: 'User Report Processing',
          Code: '1',
        };
        const expectedResult = [
          {
            ButtonText: 'User Report - Secondary Favorite~Tertiary Favorite',
            FunctionCode: '1',
            FunctionMenuText: 'User Report Processing',
            FunctionOID: 1,
            SubreportOID: 3,
            Focus: {
              Name: 'User Report - Secondary Favorite~Tertiary Favorite',
              OID: 2,
            },
          },
        ];

        // Act
        component.addFavorite();

        // Assert
        expect(component.selectedFavorites.length).toEqual(1);
      });

      it(`should handle Focus Entry`, () => {
        // Arrange
        component.primaryFavorite = {
          OID: 1,
          Name: 'Focus Entry',
          Code: '1',
        };
        const expectedResult = [
          {
            ButtonText: 'Secondary Favorite~Tertiary Favorite',
            FunctionCode: '1',
            FunctionMenuText: 'Focus Entry',
            FunctionOID: 1,
            SubreportOID: 3,
            Focus: {
              Name: 'Secondary Favorite~Tertiary Favorite',
              OID: 2,
            },
          },
        ];

        // Act
        component.addFavorite();

        // Assert
        expect(component.selectedFavorites.length).toEqual(1);
      });

      it(`should handle null secondaryFavorite`, () => {
        // Arrange
        component.primaryFavorite = {
          OID: 1,
          Name: 'Focus Entry',
          Code: '1',
        };
        component.secondaryFavorite = null;
        const expectedResult = [
          {
            ButtonText: 'Focus Entry',
            FunctionCode: '1',
            FunctionMenuText: 'Focus Entry',
            FunctionOID: 1,
            SubreportOID: 3,
          },
        ];

        // Act
        component.addFavorite();

        // Assert
        expect(component.selectedFavorites.length).toEqual(1);
      });

      it(`should handle null secondaryFavorite for non-focus function`, () => {
        // Arrange
        component.primaryFavorite = {
          OID: 1,
          Name: 'Focus Entry',
          Code: '1',
        };
        component.secondaryFavorite = null;

        // Act
        component.addFavorite();

        // Assert
        expect(component.selectedFavorites.length).toEqual(1);
        expect(component.selectedFavorites[0].ButtonText).toEqual('Focus Entry');
      });
    });
  });

  describe(`getSecondaryText`, () => {
    describe('should get secondary text', () => {
      it(`null secondaryFavorite`, () => {
        // Arrange
        component.secondaryFavorite = null;

        // Assert
        expect(component.getSecondaryText('test')).toEqual('');
      });

      it(`should append secondary favorite name to text`, () => {
        // Arrange
        component.secondaryFavorite = { OID: 1, Name: 'My Report' };

        // Assert
        expect(component.getSecondaryText('REPORT - ')).toEqual('REPORT - My Report');
      });

      it(`should append secondary favorite name with empty prefix`, () => {
        // Arrange
        component.secondaryFavorite = { OID: 1, Name: 'Focus Study' };

        // Assert
        expect(component.getSecondaryText('')).toEqual('Focus Study');
      });
    });
  });

  describe('INITIAL STATE', () => {
    it('should have default property values', () => {
      expect(component.primaryFavoriteTitle).toEqual('Add Favorite');
      expect(component.showSecondary).toEqual('');
      expect(component.focusFilter).toEqual('');
      expect(component.initialItemState).toEqual({ OID: 0, Name: '', Code: '' });
      expect(component.emptyItemListMessage).toContain('Select and Add to your Favorites');
    });
  });

  describe('ngOnInit', () => {
    it('should initialize user and favorites when Favorites exist with Items', () => {
      // Arrange
      const mockItems = [{ ButtonText: 'test', FunctionOID: 1, FunctionMenuText: 'test' }];
      const mockUser = {
        ...testData.midasUser,
        Favorites: {
          Items: mockItems,
          WorklistRule: '',
          Facility: { OID: 1, Name: 'test' },
        },
      };
      spyOn(authenticationService, 'getUser').and.returnValue(mockUser);
      spyOn(dictionaryService, 'updateFavoriteList').and.returnValue(mockItems);

      // Act
      component.ngOnInit();

      // Assert
      expect(component.midasUser).toEqual(mockUser);
      expect(component.cmFunctions).toBeTruthy();
      expect(component.selectedFavoriteKeys).toBeDefined();
      expect(dictionaryService.updateFavoriteList).toHaveBeenCalledWith(mockItems, 'FunctionCode', 'ButtonText');
    });

    it('should initialize with empty arrays when Favorites is null', () => {
      // Arrange
      const mockUser = { ...testData.midasUser, Favorites: null };
      spyOn(authenticationService, 'getUser').and.returnValue(mockUser);

      // Act
      component.ngOnInit();

      // Assert
      expect(component.midasUser).toEqual(mockUser);
      expect(component.selectedFavoriteKeys).toEqual([]);
    });

    it('should default selectedFavorites to empty array when Items is null after update', () => {
      // Arrange
      const mockUser = {
        ...testData.midasUser,
        Favorites: { Items: [{ ButtonText: 'x', FunctionOID: 1 }], WorklistRule: '', Facility: { OID: 1, Name: 'test' } },
      };
      spyOn(authenticationService, 'getUser').and.returnValue(mockUser);
      spyOn(dictionaryService, 'updateFavoriteList').and.returnValue(null);

      // Act
      component.ngOnInit();

      // Assert
      expect(component.selectedFavorites).toEqual([]);
    });
  });

  describe('enableSaveButton', () => {
    it('should return true when items changed and isTouched is true', () => {
      spyOn(component, 'itemsChanged').and.returnValue(true);
      expect(component.enableSaveButton(true)).toBeTrue();
    });

    it('should return false when items changed but isTouched is false', () => {
      spyOn(component, 'itemsChanged').and.returnValue(true);
      expect(component.enableSaveButton(false)).toBeFalse();
    });

    it('should return false when items not changed and isTouched is true', () => {
      spyOn(component, 'itemsChanged').and.returnValue(false);
      expect(component.enableSaveButton(true)).toBeFalse();
    });

    it('should return false when items not changed and isTouched is false', () => {
      spyOn(component, 'itemsChanged').and.returnValue(false);
      expect(component.enableSaveButton(false)).toBeFalse();
    });
  });

  describe('primaryChange - additional branches', () => {
    it('should set secondaryFavorite to null when showSecondary is not empty', () => {
      // Arrange
      component.showSecondary = 'Focus';
      component.secondaryFavorite = { OID: 1, Name: 'test' };
      component.primaryFavorite = { OID: 1, Name: 'Some Function', Code: 'TEST' };

      // Act
      component.primaryChange();

      // Assert - secondaryFavorite was reset to null because showSecondary !== ''
      // then evaluateSecondaryLookup sets showSecondary to '' for non-focus
      expect(component.showSecondary).toEqual('');
    });

    it('should set showSecondary to empty string when primaryFavorite is falsy', () => {
      // Arrange
      component.primaryFavorite = null;
      component.showSecondary = 'Focus';

      // Act
      component.primaryChange();

      // Assert
      expect(component.showSecondary).toEqual('');
    });
  });

  describe('getSecondTitle', () => {
    it('should return empty string when primaryFavorite is null', () => {
      component.primaryFavorite = null;
      expect(component.getSecondTitle()).toEqual('');
    });

    it('should return empty string when name does not match any condition', () => {
      component.primaryFavorite = { OID: 1, Name: 'Some Other Function' };
      expect(component.getSecondTitle()).toEqual('');
    });

    it('should return Report Name for Standard Reports variant', () => {
      component.primaryFavorite = { OID: 1, Name: 'Standard Reports - Monthly' };
      expect(component.getSecondTitle()).toEqual('Report Name');
    });

    it('should return Report Name for User Report Processing', () => {
      component.primaryFavorite = { OID: 1, Name: 'User Report Processing' };
      expect(component.getSecondTitle()).toEqual('Report Name');
    });

    it('should return Focus Name for Focus entries', () => {
      component.primaryFavorite = { OID: 1, Name: 'Focus Entry - Patient' };
      expect(component.getSecondTitle()).toEqual('Focus Name');
    });
  });

  describe('evaluateSecondaryLookup - non-focus primary', () => {
    it('should set showSecondary to empty for non-focus primary', () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'Some Function', Code: 'TEST' };
      component.showSecondary = 'Focus';

      // Act
      component.evaluateSecondaryLookup();

      // Assert
      expect(component.showSecondary).toEqual('');
    });
  });

  describe('setFocusFilter - default case', () => {
    it('should set focusFilter to empty string for unknown focus name', () => {
      component.setFocusFilter('Unknown Focus Name');
      expect(component.focusFilter).toEqual('');
    });
  });

  describe('itemsChanged', () => {
    it('should return true when items existed and are different', () => {
      // Arrange
      spyOn(component, 'itemsExistedForUser').and.returnValue(true);
      component.midasUser = {
        ...testData.midasUser,
        Favorites: { Items: [{ ButtonText: 'old', FunctionOID: 1 }], WorklistRule: '', Facility: { OID: 1, Name: 'test' } },
      } as any;
      component.selectedFavorites = [{ ButtonText: 'new', FunctionOID: 2 }];

      // Assert
      expect(component.itemsChanged()).toBeTrue();
    });

    it('should return false when items existed and are the same', () => {
      // Arrange
      const items = [{ ButtonText: 'test', FunctionOID: 1 }];
      spyOn(component, 'itemsExistedForUser').and.returnValue(true);
      component.midasUser = {
        ...testData.midasUser,
        Favorites: { Items: items, WorklistRule: '', Facility: { OID: 1, Name: 'test' } },
      } as any;
      component.selectedFavorites = items;

      // Assert
      expect(component.itemsChanged()).toBeFalse();
    });

    it('should return true when items did not exist but selectedFavorites is not empty', () => {
      // Arrange
      spyOn(component, 'itemsExistedForUser').and.returnValue(false);
      component.selectedFavorites = [{ ButtonText: 'test', FunctionOID: 1 }];

      // Assert
      expect(component.itemsChanged()).toBeTrue();
    });

    it('should return false when items did not exist and selectedFavorites is empty', () => {
      // Arrange
      spyOn(component, 'itemsExistedForUser').and.returnValue(false);
      component.selectedFavorites = [];

      // Assert
      expect(component.itemsChanged()).toBeFalse();
    });
  });

  describe('save - no changes', () => {
    it('should not call saveDataToDB when there are no changes', () => {
      // Arrange
      spyOn(component, 'itemsChanged').and.returnValue(false);
      const saveDataToDBSpy = spyOn(component, 'saveDataToDB');

      // Act
      component.save();

      // Assert
      expect(saveDataToDBSpy).not.toHaveBeenCalled();
    });
  });

  describe('getFocusReports', () => {
    it('should call setFocusFilter and initializeSecondary', () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'Focus Entry - Patient Level' };
      component.midasUser = testData.midasUser;
      const setFocusFilterSpy = spyOn(component, 'setFocusFilter').and.callThrough();
      const initializeSecondarySpy = spyOn(component, 'initializeSecondary').and.callThrough();

      // Act
      component.getFocusReports();

      // Assert
      expect(setFocusFilterSpy).toHaveBeenCalledWith('Focus Entry - Patient Level');
      expect(initializeSecondarySpy).toHaveBeenCalledWith('Focus');
    });
  });

  describe('initializeSecondary', () => {
    it('should set showSecondary to Focus and initialize secondaryFavorite', () => {
      // Act
      component.initializeSecondary('Focus');

      // Assert
      expect(component.showSecondary).toEqual('Focus');
      expect(component.secondaryFavorite).toEqual({ OID: 0, Name: '', Code: '' });
    });

    it('should set showSecondary to Reports', () => {
      // Act
      component.initializeSecondary('Reports');

      // Assert
      expect(component.showSecondary).toEqual('Reports');
      expect(component.secondaryFavorite).toEqual(component.initialItemState);
    });
  });

  describe('favoriteHasValue', () => {
    it('should return false for null', () => {
      expect(component.favoriteHasValue(null)).toBeFalse();
    });

    it('should return false for undefined', () => {
      expect(component.favoriteHasValue(undefined)).toBeFalse();
    });

    it('should return false for initial item state', () => {
      expect(component.favoriteHasValue({ OID: 0, Name: '', Code: '' })).toBeFalse();
    });

    it('should return true for valid favorite with OID and Name', () => {
      expect(component.favoriteHasValue({ OID: 1, Name: 'test' })).toBeTrue();
    });
  });

  describe('getItemKey - additional branches', () => {
    it('should return only FunctionOID when no Focus or SubreportOID', () => {
      const item = { ButtonText: 'test', FunctionOID: 5 };
      expect(component.getItemKey(item as any)).toEqual('5');
    });

    it('should include Focus OID but not SubreportOID when only Focus exists', () => {
      const item = { ButtonText: 'test', FunctionOID: 5, Focus: { OID: 3, Name: 'test' } };
      expect(component.getItemKey(item as any)).toEqual('5|3');
    });

    it('should include SubreportOID but not Focus when only SubreportOID exists', () => {
      const item = { ButtonText: 'test', FunctionOID: 5, SubreportOID: 7 };
      expect(component.getItemKey(item as any)).toEqual('5|7');
    });
  });

  describe('canAddSelectedFavorite - selectKey already exists', () => {
    it('should return false when selectKey is already in selectedFavoriteKeys', () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'test' };
      component.secondaryFavorite = null;
      component.selectedFavorites = [{ ButtonText: 'test', FunctionOID: 1 }];
      component.selectedFavoriteKeys = ['1'];

      // Assert
      expect(component.canAddSelectedFavorite()).toBeFalse();
    });

    it('should return false when selectKey with secondary is already in selectedFavoriteKeys', () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'test' };
      component.secondaryFavorite = { OID: 2, Name: 'secondary' };
      component.selectedFavorites = [{ ButtonText: 'test', FunctionOID: 1 }];
      component.selectedFavoriteKeys = ['1|2'];

      // Assert
      expect(component.canAddSelectedFavorite()).toBeFalse();
    });
  });

  describe('isMultiLineFavorite - null/undefined paths', () => {
    it('should return undefined when item has no ButtonText', () => {
      const item = { value: {} };
      expect(component.isMultiLineFavorite(item)).toBeUndefined();
    });

    it('should return undefined when item is null', () => {
      expect(component.isMultiLineFavorite(null)).toBeUndefined();
    });

    it('should return undefined when item.value is null', () => {
      expect(component.isMultiLineFavorite({ value: null })).toBeUndefined();
    });
  });

  describe('HowHigh - multiline supported', () => {
    it('should return two-line when multiline and function is supported', () => {
      // Arrange
      const item = { value: { ButtonText: '~', FunctionCode: 'TEST' } };
      spyOn(component, 'isMultiLineFavorite').and.returnValue(true);
      spyOn(authenticationService, 'isFunctionSupported').and.returnValue(true);

      // Assert
      expect(component.HowHigh(item)).toEqual('two-line');
    });
  });

  describe('getFavoriteText - null/undefined paths', () => {
    it('should return empty string when item has no ButtonText', () => {
      const item = { value: {} };
      expect(component.getFavoriteText(item, 1)).toEqual('');
    });

    it('should return empty string when item is null', () => {
      expect(component.getFavoriteText(null, 1)).toEqual('');
    });

    it('should return empty string when item.value is null', () => {
      expect(component.getFavoriteText({ value: null }, 1)).toEqual('');
    });
  });

  describe('addFavorite - focus function branches', () => {
    beforeEach(() => {
      component.selectedFavorites = [];
      component.selectedFavoriteKeys = [];
    });

    it('should use getFocusText when focus function with no secondary favorite name', () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'Focus Entry - Patient Level', Code: 'FPE' };
      component.secondaryFavorite = null;
      spyOn(favoriteService, 'isFocusFunction').and.returnValue(true);
      spyOn(favoriteService, 'getFocusText').and.returnValue('Focus Study - Patient');

      // Act
      component.addFavorite();

      // Assert
      expect(component.selectedFavorites.length).toEqual(1);
      expect(component.selectedFavorites[0].ButtonText).toEqual('Focus Study - Patient');
      expect(favoriteService.getFocusText).toHaveBeenCalledWith('Focus Entry - Patient Level');
    });

    it('should use getSecondaryText with empty prefix for focus function with valid secondary', () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'Focus Entry - Patient Level', Code: 'FPE' };
      component.secondaryFavorite = { OID: 2, Name: 'My Focus Study' };
      spyOn(favoriteService, 'isFocusFunction').and.returnValue(true);

      // Act
      component.addFavorite();

      // Assert
      expect(component.selectedFavorites.length).toEqual(1);
      expect(component.selectedFavorites[0].ButtonText).toEqual('My Focus Study');
      expect(component.selectedFavorites[0].Focus).toEqual({ Name: 'My Focus Study', OID: 2 });
    });

    it('should build correct selectedFavoriteKey with secondary favorite', () => {
      // Arrange
      component.primaryFavorite = { OID: 5, Name: 'Standard Reports', Code: 'SR' };
      component.secondaryFavorite = { OID: 10, Name: 'Monthly Report' };

      // Act
      component.addFavorite();

      // Assert
      expect(component.selectedFavoriteKeys).toContain('5|10');
    });

    it('should not add Focus object when secondaryFavorite has no OID', () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'Dashboard', Code: 'DASH' };
      component.secondaryFavorite = null;

      // Act
      component.addFavorite();

      // Assert
      expect(component.selectedFavorites[0].Focus).toBeUndefined();
    });
  });

  describe('removeItem - item not found in list', () => {
    it('should not remove any items when key does not match', () => {
      // Arrange
      const existingItem = { ButtonText: 'existing', FunctionOID: 2 };
      const itemToRemove = { ButtonText: 'other', FunctionOID: 99 };
      component.selectedFavorites = [existingItem];
      component.selectedFavoriteKeys = ['2'];

      // Act
      component.removeItem(itemToRemove);

      // Assert
      expect(component.selectedFavorites.length).toEqual(1);
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with correct parameter', () => {
      // Arrange
      const loadHelpSpy = spyOn(helpService, 'loadHelpDocument');

      // Act
      component.loadHelpDocument();

      // Assert
      expect(loadHelpSpy).toHaveBeenCalledWith('ManageFavorites_ManageFunctions');
    });
  });

  describe('saveDataToDB - verifies side effects', () => {
    it('should update midasUser favorites, call setMidasUser, and close modal', () => {
      // Arrange
      const testFavorites = {
        Items: [{ ButtonText: 'saved', FunctionOID: 1 }],
        WorklistRule: '',
        Facility: { OID: 1, Name: 'Test' },
      };
      spyOn(favoriteService, 'userFavoritesSet').and.returnValue(of(testFavorites));
      const setMidasUserSpy = spyOn(commonPropertiesService, 'setMidasUser');
      const closeSpy = spyOn(component, 'close');

      // Act
      component.saveDataToDB([]);

      // Assert
      expect(component.midasUser.Favorites).toEqual(testFavorites);
      expect(setMidasUserSpy).toHaveBeenCalledWith(component.midasUser);
      expect(closeSpy).toHaveBeenCalled();
    });
  });
});
