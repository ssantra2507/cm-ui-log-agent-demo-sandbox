import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MemberRelationsDepartmentReferralsComponent } from './department-referrals.component';

describe(' DepartmentReferrals1Component', () => {
  let component: MemberRelationsDepartmentReferralsComponent;
  let fixture: ComponentFixture<MemberRelationsDepartmentReferralsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [MemberRelationsDepartmentReferralsComponent],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(MemberRelationsDepartmentReferralsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
