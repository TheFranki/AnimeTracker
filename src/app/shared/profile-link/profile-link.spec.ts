import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProfileLink } from './profile-link';

describe('ProfileLink', () => {
  let component: ProfileLink;
  let fixture: ComponentFixture<ProfileLink>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfileLink],
    }).compileComponents();

    fixture = TestBed.createComponent(ProfileLink);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
