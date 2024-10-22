import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SociodemographicInfoComponent } from './sociodemographic-info.component';

describe('SociodemographicInfoComponent', () => {
  let component: SociodemographicInfoComponent;
  let fixture: ComponentFixture<SociodemographicInfoComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SociodemographicInfoComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(SociodemographicInfoComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
