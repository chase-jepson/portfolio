import { levelOf, shownStats } from '../../lib/stats.ts';
import type { Profile } from '../../lib/profile.ts';
import type { Icon } from '../app/app-icons.tsx';
import { FlameIcon, LessonsDoneIcon, WordsIcon } from './profile-icons.tsx';

interface TileProps {
  icon: Icon;
  value: number;
  label: string;
}

function Tile({ icon: TileIcon, value, label }: TileProps) {
  return (
    <li class="stat" data-stat>
      <TileIcon />
      <b class="number">{value}</b>
      <span>{label}</span>
    </li>
  );
}

export function Stats({ profile }: { profile: Profile }) {
  const { isSample, streakDays, lessonsDone, wordsLearned, xp } = shownStats(profile);
  const { level, name, xpInLevel, xpToNext } = levelOf(xp);
  return (
    <div class="group progress-card">
      <div class="level" data-level>
        <div>
          <h2 class="level-name" lang="es-MX">
            {name}
          </h2>
          <p class="small">Level {level}</p>
        </div>
        <p class="level-xp number">{xp} XP</p>
        {xpToNext === null ? (
          <p class="small">Max level reached!</p>
        ) : (
          <>
            <progress class="level-bar" value={xpInLevel} max={xpInLevel + xpToNext} aria-hidden="true" />
            <p class="small">{xpToNext} XP to next level</p>
          </>
        )}
      </div>
      <ul class="stats">
        <Tile icon={FlameIcon} value={streakDays} label="Current Streak" />
        <Tile icon={LessonsDoneIcon} value={lessonsDone} label="Lessons Done" />
        <Tile icon={WordsIcon} value={wordsLearned} label="Words Learned" />
      </ul>
      {isSample && (
        <p class="sample-note" data-sample>
          <span class="tag">Sample</span> Play something, and these numbers become yours.
        </p>
      )}
    </div>
  );
}
