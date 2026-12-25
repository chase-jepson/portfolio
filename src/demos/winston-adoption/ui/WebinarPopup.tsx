import type { Press } from '../logic/popups';

const Picture = () => (
  <div class="wp-film" role="img" aria-label="A drawing of the video: a delivery typed in by hand on the left, and the same delivery ready to approve on the right.">
    <div class="wp-film__side">
      <b>Your team, by hand</b>
      <p>Still typing. <em>Line 9 of 14.</em></p>
      <ul class="wp-film__lines"><li /><li /><li class="is-now" /><li /></ul>
    </div>
    <div class="wp-film__side wp-film__side--winston">
      <b>Winston</b>
      <p>Approved <em>before the box lands.</em></p>
      <div class="wp-film__card"><span /><span /><i>✓ Approve</i></div>
    </div>
  </div>
);

export function WebinarPopup({ onPress }: { onPress: (action: Press) => void }) {
  return (
    <div class="wp-webinar">
      <button type="button" class="wp-webinar__close" aria-label="Close invitation" onClick={() => onPress('close')}>×</button>
      <Picture />
      <div class="wp-webinar__body">
        <span class="wp-logo">Winston</span>
        <h2 id="wp-title-webinar">One Friday at a dispensary, run two ways.</h2>
        <p class="wp-webinar__words">On the left, a team does the back office by hand. On the right, Winston drafts the same work for them to approve.</p>
        <div class="wp-webinar__row">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M4 3h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM2 6.5h12M5.5 1.5v3M10.5 1.5v3" /></svg>
          <p><b>Live webinar · Tue, Oct 27 · 11 AM PT</b>Winston intro and use cases</p>
          <button type="button" class="wp-pill wp-pill--full" onClick={() => onPress('register')}>Register <span aria-hidden="true">→</span></button>
        </div>
        <div class="wp-webinar__more">
          <button type="button" class="wp-pill" onClick={() => onPress('signin')}>Sign in with Treez</button>
          <button type="button" class="wp-later" onClick={() => onPress('later')}>Remind me later</button>
        </div>
      </div>
    </div>
  );
}
