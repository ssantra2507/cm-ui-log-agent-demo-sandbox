import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HeaderComponent } from './header.component';
import { Filefunctions } from 'src/app/cm-core/classes/filefunctions';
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
    fb = TestBed.get(UntypedFormBuilder);
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });

  xit('should call AttachFile with correct parameters', () => {
    // Mock dependencies and necessary data
    const isInquiryMode = true;

    // Spy on AttachFile method
    const attachFileSpy = spyOn(Filefunctions.prototype, 'AttachFile').and.returnValue(null);
  });
});
