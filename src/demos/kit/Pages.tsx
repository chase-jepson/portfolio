import './css/base.css';
import './css/pages.css';
import { IconChevronLeft, IconChevronRight } from './icons-controls';
import { pageNumbers } from './logic/pages';

interface PagesProps {
  page: number;
  count: number;
  onPage: (page: number) => void;
}

export function Pages({ page, count, onPage }: PagesProps) {
  return (
    <nav aria-label="Pages">
      <ul class="k-pages" role="list">
        <li>
          <button type="button" class="k-page" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            <IconChevronLeft />
          </button>
        </li>
        {pageNumbers(count, page).map((entry, index) => (
          <li key={entry === 'gap' ? `gap-${index}` : entry}>
            {entry === 'gap' ? (
              <span class="k-page k-page--gap" aria-hidden="true">…</span>
            ) : (
              <button type="button" class="k-page" aria-label={`Page ${entry}`} aria-current={entry === page ? 'page' : undefined} onClick={() => onPage(entry)}>
                {entry}
              </button>
            )}
          </li>
        ))}
        <li>
          <button type="button" class="k-page" aria-label="Next page" disabled={page >= count} onClick={() => onPage(page + 1)}>
            <IconChevronRight />
          </button>
        </li>
      </ul>
    </nav>
  );
}
