import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';

import { DescriptionTabComponent } from './description-tab.component';

xdescribe('DescriptionTabComponent', () => {
  let component: DescriptionTabComponent;
  let fixture: ComponentFixture<DescriptionTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DescriptionTabComponent ],
      providers: [
        BsModalService
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DescriptionTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
