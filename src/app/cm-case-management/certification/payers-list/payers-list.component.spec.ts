import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HCMPayersListComponent } from './payers-list.component';

describe('PayersListComponent', () => {
  let component: HCMPayersListComponent;
  let fixture: ComponentFixture<HCMPayersListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HCMPayersListComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(HCMPayersListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
