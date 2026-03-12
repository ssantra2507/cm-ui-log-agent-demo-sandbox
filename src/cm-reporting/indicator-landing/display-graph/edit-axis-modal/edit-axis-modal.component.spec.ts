import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditAxisModalComponent } from './edit-axis-modal.component';

describe('EditAxisModalComponent', () => {
  let component: EditAxisModalComponent;
  let fixture: ComponentFixture<EditAxisModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditAxisModalComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(EditAxisModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
