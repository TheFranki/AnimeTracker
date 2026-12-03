import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SearchAnime } from './search-anime';

describe('SearchAnime', () => {
  let component: SearchAnime;
  let fixture: ComponentFixture<SearchAnime>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SearchAnime],
    }).compileComponents();

    fixture = TestBed.createComponent(SearchAnime);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
