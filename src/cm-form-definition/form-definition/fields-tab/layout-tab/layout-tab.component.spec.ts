import { ComponentFixture, TestBed } from '@angular/core/testing';
import * as focusCriteriaDefnCriteriaMock from '../../../../cm-mock/focusCriteriaDefnCriteriaMock'

import { BsModalService } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';

import { LayoutTabComponent } from './layout-tab.component';

describe('LayoutTabComponent', () => {
  let component: LayoutTabComponent;
  let fixture: ComponentFixture<LayoutTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ LayoutTabComponent ],
      providers: [ BsModalService,
        ComponentLoaderFactory ,
        PositioningService]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LayoutTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  
  describe(`checkFieldsToShow`, () => {
    it(`should show/hide required fields`, () => {
      // Arrange
      component.theModel = focusCriteriaDefnCriteriaMock.mockTextName
      
      // Act
      component.checkFieldsToShow();

      // Assert
      expect(component.fieldsToShow).toEqual(component.fieldsToShow = {
        promptWidth: true,
        fieldWidth: true,
        fieldHeight: false,
        layoutRow: true,
        layoutColumn: true,
      });
    });

    it(`should show/hide required fields`, () => {
      // Arrange
      component.theModel = focusCriteriaDefnCriteriaMock.mockHtmlCodeName
      
      // Act
      component.checkFieldsToShow();

      // Assert
      expect(component.fieldsToShow).toEqual(component.fieldsToShow = {
        promptWidth: false,
        fieldWidth: false,
        fieldHeight: false,
        layoutRow: true,
        layoutColumn: true,
      });
    });
  });
});
