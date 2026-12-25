export const APP_STORE_URL = 'https://apps.apple.com/us/app/chido-guey/id6761034601';
export const APP_LESSONS = 'over 80 lessons';

export function AppStoreLink({ label }: { label: string }) {
  return (
    <a class="store-link" href={APP_STORE_URL} target="_blank" rel="noopener">
      {label} <span aria-hidden="true">↗</span>
    </a>
  );
}
