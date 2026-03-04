import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HeaderComponent } from './header.component';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { UntypedFormBuilder } from '@angular/forms';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  let fb = new UntypedFormBuilder();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fb = TestBed.inject(UntypedFormBuilder);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it('should emit validateFormEmitter when validateForm is called', () => {
    // Arrange
    spyOn(component.validateFormEmitter, 'emit');

    // Act
    component.validateForm('singledocument');

    // Assert
    expect(component.validateFormEmitter.emit).toHaveBeenCalledWith('singledocument');
  });
});
