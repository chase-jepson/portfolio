import type { Reminder } from '../../lib/profile.ts';
import type { ReminderKind } from '../../lib/reminders.ts';
import type { TabProps } from '../app/tabs.ts';

interface SwitchProps {
  label: string;
  isOn: boolean;
  isDisabled?: boolean;
  onChange: (isOn: boolean) => void;
}

function Switch({ label, isOn, isDisabled, onChange }: SwitchProps) {
  return (
    <label class="row">
      <span>{label}</span>
      <input
        type="checkbox"
        role="switch"
        class="switch"
        checked={isOn}
        disabled={isDisabled}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
    </label>
  );
}

interface ReminderRowsProps {
  label: string;
  reminder: Reminder;
  isDisabled: boolean;
  onChange: (change: Partial<Reminder>) => void;
}

function ReminderRows({ label, reminder, isDisabled, onChange }: ReminderRowsProps) {
  return (
    <>
      <Switch label={label} isOn={reminder.isOn} isDisabled={isDisabled} onChange={(isOn) => onChange({ isOn })} />
      {reminder.isOn && (
        <label class="row">
          <span>Time</span>
          <input
            type="time"
            class="time"
            aria-label={`${label} time`}
            value={reminder.time}
            disabled={isDisabled}
            onInput={({ currentTarget }) => currentTarget.value && onChange({ time: currentTarget.value })}
            onBlur={({ currentTarget }) => void (currentTarget.value = reminder.time)}
          />
        </label>
      )}
    </>
  );
}

export function Reminders({ store }: TabProps) {
  const { reminders, streakDays } = store.profile;
  const { isEnabled, daily, streak } = reminders;
  const willSend = isEnabled && (daily.isOn || (streak.isOn && streakDays > 0));
  const setReminder = (kind: ReminderKind, change: Partial<Reminder>) =>
    store.updateProfile((p) => ({
      ...p,
      reminders: { ...p.reminders, [kind]: { ...p.reminders[kind], ...change } },
    }));
  return (
    <section>
      <h2 class="group-title">Reminders</h2>
      <div class="group rows">
        <Switch
          label="Enable Reminders"
          isOn={isEnabled}
          onChange={(isOn) => store.updateProfile((p) => ({ ...p, reminders: { ...p.reminders, isEnabled: isOn } }))}
        />
        <ReminderRows
          label="Daily Reminder"
          reminder={daily}
          isDisabled={!isEnabled}
          onChange={(change) => setReminder('daily', change)}
        />
        <ReminderRows
          label="Streak at Risk"
          reminder={streak}
          isDisabled={!isEnabled}
          onChange={(change) => setReminder('streak', change)}
        />
      </div>
      {streakDays === 0 && <p class="small group-note">The app sends “Streak at Risk” only when you have a streak.</p>}
      {willSend && (
        <p class="small group-note">
          To see one arrive, press “Skip to” {store.device === null ? 'below' : 'above the device'}. Your own device gets no notification.
        </p>
      )}
    </section>
  );
}
