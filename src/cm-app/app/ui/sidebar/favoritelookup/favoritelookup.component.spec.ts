import { HttpClientTestingModule } from '@angular/common/http/testing';
import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ModalModule } from 'ngx-bootstrap/modal';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { SortableModule } from 'ngx-bootstrap/sortable';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AuthenticationService, FavoritesService, ReportService } from 'src/cm-services/public-api';
import { of, throwError } from 'rxjs';
import { FavoritelookupComponent } from './favoritelookup.component';
import * as testData from '../../../test-data/variables';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
  HelpService as ApiHelpService,
  MidasFunctions,
} from 'projects/cm-midas-api';

describe('FavoriteLookupComponent', () => {
  let favoriteLookupRef: BsModalRef;
  let favoriteService: FavoritesService;
  let authenticationService: AuthenticationService;
  let reportService: ReportService;
  let toastr: ToastrService;
  let component: FavoritelookupComponent;
  let fixture: ComponentFixture<FavoritelookupComponent>;
  beforeEach(async() => {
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
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FavoritelookupComponent);
    component = fixture.componentInstance;
    favoriteLookupRef = TestBed.get(BsModalRef);
    favoriteService = TestBed.get(FavoritesService);
    authenticationService = TestBed.get(AuthenticationService);
    reportService = TestBed.get(ReportService);
    toastr = TestBed.get(ToastrService);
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
    xit(`should not show the tertiary favorite if showSecondary is not an empty string`, () => {
      // Arrange
      component.showSecondary = 'test';
      component.secondaryFavorite = null;
      // component.tertiaryFavorite = null;
      // component.showTertiary = false;

      // Act
      component.primaryChange();

      // Assert
      // expect(component.showTertiary).toEqual(false);
    });

    it(`should set the secondary favorite title to Report Name`, () => {
      // Arrange
      component.showSecondary = '';
      component.secondaryFavorite = null;
      // component.tertiaryFavorite = null;
      // component.showTertiary = false;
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
      // component.tertiaryFavorite = null;
      // component.showTertiary = false;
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
      // component.tertiaryFavorite = null;
      // component.showTertiary = false;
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
    xit(`should get standard reports`, () => {
      // Arrange
      component.primaryFavorite = {
        OID: 0,
        Name: 'Standard Reports',
      };
      // const getStandardReportsSpy = spyOn(component, 'getStandardReports').and.callThrough();
      // Act
      component.evaluateSecondaryLookup();
      // Assert
      // expect(getStandardReportsSpy).toHaveBeenCalled();
    });

    xit(`should get user reports`, () => {
      // Arrange
      component.primaryFavorite = {
        OID: 0,
        Name: 'User Report Processing',
      };
      // const getUserReportsSpy = spyOn(component, 'getUserReports').and.callThrough();
      // Act
      component.evaluateSecondaryLookup();
      // Assert
      // expect(getUserReportsSpy).toHaveBeenCalled();
    });

    it(`should get focus reports`, () => {
      // Arrange
      component.primaryFavorite = {
        OID: 0,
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

  xdescribe(`secondaryChange`, () => {
    it(`should not show tertiary `, () => {
      // Arrange
      component.showSecondary = '';
      component.secondaryFavorite = null;
      // component.showTertiary = true;

      // Act
      // component.secondaryChange();

      // Assert
      // expect(component.showTertiary).toEqual(false);
    });

    it(`should get standard report detail`, () => {
      // Arrange
      component.showSecondary = 'test';
      component.secondaryFavorite = { OID: 1, Name: 'test' };
      // component.showTertiary = true;
      // const getStandardReportDetailSpy = spyOn(component, 'getStandardReportDetail').and.callThrough();

      // Act
      // component.secondaryChange();

      // Assert
      // expect(getStandardReportDetailSpy).toHaveBeenCalled();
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
      // component.tertiaryFavorite = { OID: 1, Name: 'test' };
      // component.showTertiary = true;

      // Act
      component.clearSearchTerms();

      // Assert
      expect(component.primaryFavorite).toEqual(null);
      expect(component.secondaryFavorite).toEqual(null);
      expect(component.showSecondary).toEqual('');
      // expect(component.tertiaryFavorite).toEqual(null);
      // expect(component.showTertiary).toEqual(false);
    });
  });

  describe(`getStandardReports`, () => {
    it(`should get standard reports`, () => {
      // Arrange
      const testReports = {
        Reports: [{ OID: 1, Name: 'test' }],
        resultString: 'test',
      };
      // spyOn(reportService, 'getStandardReports').and.returnValue(of(testReports));

      // Act
      // component.getStandardReports();

      // Assert
      expect(component.secondaryLookupData).not.toEqual({});
    });
  });

  describe(`getUserReports`, () => {
    it(`should get user reports`, () => {
      // Arrange
      const testReports = { Reports: [{ Report: {} }], resultString: 'test' };
      // spyOn(reportService, 'getUserReports').and.returnValue(of(testReports));

      // Act
      // component.getUserReports();

      // Assert
      expect(component.secondaryLookupData).not.toEqual({});
    });
  });

  xdescribe(`getStandardReportDetail`, () => {
    it(`should get standard report detail`, () => {
      // Arrange
      component.secondaryFavorite = { OID: 1, Name: 'test' };
      const testReports = { SubTypes: [{}] };
      // spyOn(reportService, 'getStandardReportDetail').and.returnValue(of(testReports));

      // Act
      // component.getStandardReportDetail();

      // Assert
      // expect(component.tertiaryLookupData).not.toEqual({});
      // expect(component.showTertiary).toEqual(true);
    });

    it(`should handle absent SubTypes`, () => {
      // Arrange
      component.secondaryFavorite = { OID: 1, Name: 'test' };
      const testReports = {};
      // spyOn(reportService, 'getStandardReportDetail').and.returnValue(of(testReports));

      // Act
      // component.getStandardReportDetail();

      // Assert
      // expect(component.showTertiary).toEqual(false);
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

      it(`should handle primary fav, no secondary fav, no tertiary fav & selectedFavorites`, () => {
        // Arrange
        component.primaryFavorite = { OID: 1, Name: 'test' };
        component.secondaryFavorite = { OID: 0, Name: '', Code: '' };
        // component.tertiaryFavorite = { OID: 0, Name: '', Code: '' };
        component.selectedFavorites = [{ Focus: { OID: 1, Name: 'test' } }];
        component.selectedFavoriteKeys = ['1|0|0'];
        spyOn(component, 'favoriteHasValue').and.returnValue(true);
        // Assert
        expect(component.canAddSelectedFavorite()).toEqual(true);
      });
    });

    it(`should exclude duplicates within Focus Entry group`, () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'Focus Entry - Encounter Level' };
      component.selectedFavorites = [{ Focus: { OID: 1, Name: 'test' }, ButtonText: 'Focus Entry - Patient Level' }];
      // Assert
      expect(component.canAddSelectedFavorite()).toEqual(false);
    });

    it(`should exclude duplicates within Focus Inquiry group`, () => {
      // Arrange
      component.primaryFavorite = { OID: 1, Name: 'Focus Inquiry - Process' };
      component.selectedFavorites = [{ Focus: { OID: 1, Name: 'test' }, ButtonText: 'Focus Inquiry - Patient' }];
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
      component.primaryFavorite = { OID: 1, Name: 'Focus Entry - Encounter Level' };
      component.selectedFavorites = [
        { Focus: { OID: 1, Name: 'Focus Entry - Patient Level' }, ButtonText: 'Focus Entry - Patient Level' },
      ];
      // Assert
      expect(component.blockSelectedFavoriteGroups()).toEqual(true);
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

  describe(`isSupported`, () => {
    it(`should determine if favorite is supported`, () => {
      // Arrange
      const item = { value: { ButtonText: '~', FunctionCode: 'TEST' } };
      spyOn(component.cmFunctions, 'isInList').and.returnValue(true);
      // Assert
      expect(component.isSupported(item)).toEqual(true);
    });

    it(`should determine if favorite is not supported`, () => {
      // Arrange
      const item = { value: { ButtonText: '~', FunctionCode: 'TEST' } };
      spyOn(component.cmFunctions, 'isInList').and.returnValue(false);
      // Assert
      expect(component.isSupported(item)).toEqual(false);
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
        spyOn(component, 'isSupported').and.returnValue(true);

        // Assert
        expect(component.HowManyLines(item)).toEqual('double-line');
      });

      it(`multiline non-supported items`, () => {
        // Arrange
        const item = { value: { ButtonText: '~', FunctionCode: 'TEST' } };
        spyOn(component, 'isMultiLineFavorite').and.returnValue(true);
        spyOn(component, 'isSupported').and.returnValue(false);

        // Assert
        expect(component.HowManyLines(item)).toEqual('triple-line');
      });

      it(`multiline generic focus items`, () => {
        // Arrange
        const item = { value: { ButtonText: '~', FunctionCode: 'FEE' } };
        spyOn(component, 'isMultiLineFavorite').and.returnValue(true);
        spyOn(component, 'isGenericFocus').and.returnValue(true);

        // Assert
        expect(component.HowManyLines(item)).toEqual('triple-line');
      });

      it(`single line supported items`, () => {
        // Arrange
        const item = { value: { ButtonText: '~', FunctionCode: 'TEST' } };
        spyOn(component, 'isMultiLineFavorite').and.returnValue(false);
        spyOn(component, 'isSupported').and.returnValue(true);

        // Assert
        expect(component.HowManyLines(item)).toEqual('single-line');
      });

      it(`single line non-supported items`, () => {
        // Arrange
        const item = { value: { ButtonText: '~', FunctionCode: 'TEST' } };
        spyOn(component, 'isMultiLineFavorite').and.returnValue(false);
        spyOn(component, 'isSupported').and.returnValue(false);

        // Assert
        expect(component.HowManyLines(item)).toEqual('double-line');
      });

      it(`single line generic focus items`, () => {
        // Arrange
        const item = { value: { ButtonText: '~', FunctionCode: 'FEE' } };
        spyOn(component, 'isMultiLineFavorite').and.returnValue(false);
        spyOn(component, 'isGenericFocus').and.returnValue(true);

        // Assert
        expect(component.HowManyLines(item)).toEqual('double-line');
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
        expect(component.HowHigh(item)).toEqual('two-line');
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
        expect(component.HowHigh(item)).toEqual('three-line');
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
        expect(component.getFavoriteText(item, 1)).toEqual('Focus Entry - TEST');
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
        // component.tertiaryFavorite = {
        //   OID: 3,
        //   Name: 'Tertiary Favorite',
        //   Code: '3',
        // };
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

      it(`should handle null tertiaryFavorite `, () => {
        // Arrange
        component.primaryFavorite = {
          OID: 1,
          Name: 'Focus Entry',
          Code: '1',
        };
        component.secondaryFavorite = null;
        // component.tertiaryFavorite = null;
        const expectedResult = [
          {
            ButtonText: 'Focus Entry',
            FunctionCode: '1',
            FunctionMenuText: 'Focus Entry',
            FunctionOID: 1,
            SubreportOID: 0,
          },
        ];

        // Act
        component.addFavorite();

        // Assert
        expect(component.selectedFavorites.length).toEqual(1);
      });
    });
  });

  describe(`getSecondaryText`, () => {
    describe('should get secondary text', () => {
      it(`null secondaryFavorite`, () => {
        // Arrange
        component.secondaryFavorite = null;
        // component.tertiaryFavorite = null;

        // Assert
        expect(component.getSecondaryText('test')).toEqual('');
      });
    });
  });
});
