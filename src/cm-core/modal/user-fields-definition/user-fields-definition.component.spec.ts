import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserFieldsDefinitionComponent } from './user-fields-definition.component';
import { FocusService } from 'projects/cm-midas-api'

describe('UserFieldsDefinitionComponent', () => {
  let component: UserFieldsDefinitionComponent;
  let fixture: ComponentFixture<UserFieldsDefinitionComponent>;
  let focusService: FocusService;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      declarations: [ UserFieldsDefinitionComponent ],
      providers: [ FocusService ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(UserFieldsDefinitionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnInit`, () => {
    it('should call getUserFieldDefinitionList', () => {
      // Arrange
      const focusServiceSpy = spyOn(focusService, 'getUserFieldDefinitionList').and.callThrough();
      // Act
      component.ngOnInit();
      // Assert
      expect(focusServiceSpy).toHaveBeenCalled();
    });
  });
});
