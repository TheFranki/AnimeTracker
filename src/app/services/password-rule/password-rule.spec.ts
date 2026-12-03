import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PasswordRule } from './password-rule';

describe('PasswordRule', () => {
  let component: PasswordRule;
  let fixture: ComponentFixture<PasswordRule>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PasswordRule],
    }).compileComponents();

    fixture = TestBed.createComponent(PasswordRule);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
