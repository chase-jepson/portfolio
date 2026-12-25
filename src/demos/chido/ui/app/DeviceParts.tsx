import { BatteryIcon, WifiIcon } from './app-icons.tsx';

function clockParts(clock: string): { time: string; half: string } {
  const [hours, minutes] = clock.split(':').map(Number);
  return { time: `${hours % 12 || 12}:${String(minutes).padStart(2, '0')}`, half: hours < 12 ? 'AM' : 'PM' };
}

export function DeviceParts({ clock }: { clock: string }) {
  const { time, half } = clockParts(clock);
  return (
    <div class="device-parts" aria-hidden="true">
      <span class="status-time">
        {time}
        <span class="status-half"> {half}</span>
      </span>
      <span class="camera" />
      <span class="status-icons">
        <WifiIcon />
        <BatteryIcon />
      </span>
      <span class="window-buttons">
        <i />
        <i />
        <i />
      </span>
      <span class="home-indicator" />
    </div>
  );
}
