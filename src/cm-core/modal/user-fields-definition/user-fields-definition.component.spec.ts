import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { HelpService } from 'src/cm-help/service/help.service';

import { UserFieldsDefinitionComponent } from './user-fields-definition.component';

describe('UserFieldsDefinitionComponent', () => {
  let component: UserFieldsDefinitionComponent;
  let fixture: ComponentFixture<UserFieldsDefinitionComponent>;
  let helpService: HelpService;
  let modalRef: BsModalRef;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      declarations: [ UserFieldsDefinitionComponent ],
      providers: [ 
        HelpService,
        BsModalRef ]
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

  xdescribe(`loadHelpDocument`, () => {
    it(`should load help document`, () => {
      // Arrange
      const helpSpy = spyOn(helpService, 'loadHelpDocument').and.callFake(() => null);
      // Act
      component.loadHelpDocument();
      // Assert
      expect(helpSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`close`, () => {
    it(`should close modalref`, () => {
      // Arrange
      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);
      // Act
      component.close();
      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });
  });
});
