import type { DeviceKind } from '../../lib/profile.ts';
import { PhoneOutline, TabletOutline, WindowOutline, type Icon } from './app-icons.tsx';

const OPTIONS: readonly { id: DeviceKind; label: string; icon: Icon }[] = [
  { id: 'iphone', label: 'iPhone', icon: PhoneOutline },
  { id: 'ipad', label: 'iPad', icon: TabletOutline },
  { id: 'mac', label: 'Mac', icon: WindowOutline },
];

interface Props {
  device: DeviceKind;
  onChange: (device: DeviceKind) => void;
}

export function DeviceSwitch({ device, onChange }: Props) {
  return (
    <fieldset class="device-switch">
      <legend>See it on</legend>
      {OPTIONS.map(({ id, label, icon: OptionIcon }) => (
        <label key={id} data-for={id}>
          <input type="radio" name="device" value={id} checked={id === device} onChange={() => onChange(id)} />
          <OptionIcon />
          {label}
        </label>
      ))}
    </fieldset>
  );
}
