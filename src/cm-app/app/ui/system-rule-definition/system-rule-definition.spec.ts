import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SystemRuleDefinition } from './system-rule-definition';

describe('SystemRuleDefinition', () => {
  let component: SystemRuleDefinition;
  let fixture: ComponentFixture<SystemRuleDefinition>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SystemRuleDefinition],
    }).compileComponents();

    fixture = TestBed.createComponent(SystemRuleDefinition);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
