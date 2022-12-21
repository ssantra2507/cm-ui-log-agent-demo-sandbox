import {  SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { mockModel } from '../../../cm-mock/theModelMock'

import { RulesTabComponent } from './rules-tab.component';
import { cmFormDefinitionModule } from 'src/cm-form-definition/cm-form-definition.module';

xdescribe('RulesTabComponent', () => {
  let component: RulesTabComponent;
  let fixture: ComponentFixture<RulesTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ cmFormDefinitionModule ],
      declarations: [ RulesTabComponent ],
      providers: [
        BsModalService,
        ComponentLoaderFactory,
        PositioningService
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RulesTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnChanges`, () => {
    it(`should handle changes detection`, () => {
      // Arrange
      const changes: SimpleChanges = {
        theModel: {
          "previousValue": undefined, 
          "currentValue": undefined, 
          "isFirstChange": undefined,
          "firstChange": true
        },
        displayDeactivatedItems: {
            "currentValue": false,
            "previousValue": undefined,
            "isFirstChange": undefined,
            "firstChange": false
        }
      }
      component.theModel = mockModel
      component.displayDeactivatedItems = false;

      // Act
      component.ngOnChanges(changes);

      // Assert
      expect(component.rulesData).toBe(mockModel);
      expect(component.selectedRule).toBe(component.rulesData[0]);
    });
  });

  describe(`ngOnChanges`, () => {
    it(`should handle changes detection`, () => {
      // Arrange
      const changes: SimpleChanges = {
        theModel: {
          "previousValue": undefined, 
          "currentValue": undefined, 
          "isFirstChange": undefined,
          "firstChange": true
        },
        displayDeactivatedItems: {
            "currentValue": false,
            "previousValue": undefined,
            "isFirstChange": undefined,
            "firstChange": false
        }
      }
      component.theModel = mockModel
      component.displayDeactivatedItems = false;

      // Act
      component.ngOnChanges(changes);

      // Assert
      expect(component.rulesData).toBe(mockModel);
      expect(component.selectedRule).toBe(component.rulesData[0]);
    });
  });
});
