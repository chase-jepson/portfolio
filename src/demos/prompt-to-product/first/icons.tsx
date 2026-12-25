import type { ComponentChildren } from 'preact';

interface LineIconProps {
  size?: number;
  class?: string;
}

const line = (drawing: ComponentChildren) =>
  function LineIcon({ size = 16, class: extra }: LineIconProps) {
    return <svg class={extra ? `f-icon ${extra}` : 'f-icon'} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">{drawing}</svg>;
  };

export const Down = line(<path d="m6 9 6 6 6-6" />);
export const Right = line(<path d="m9 6 6 6-6 6" />);
export const Left = line(<path d="m15 6-6 6 6 6" />);
export const Cross = line(<path d="M6 6l12 12M18 6 6 18" />);
export const Check = line(<path d="m4 12.5 5 5L20 6.5" />);
export const Plus = line(<path d="M12 5v14M5 12h14" />);
export const Glass = line(<><circle cx="11" cy="11" r="7.5" /><path d="m21 21-4.7-4.7" /></>);
export const Info = line(<><circle cx="12" cy="12" r="9.5" /><path d="M12 11.5V17M12 7.5v.1" /></>);
export const Question = line(<><circle cx="12" cy="12" r="9.5" /><path d="M9.2 9a2.9 2.9 0 0 1 5.6 1c0 1.9-2.8 2.4-2.8 4M12 17.2v.1" /></>);
export const Person = line(<><circle cx="12" cy="7.5" r="4" /><path d="M5 21v-1.5a4.5 4.5 0 0 1 4.5-4.5h5a4.5 4.5 0 0 1 4.5 4.5V21" /></>);
export const Download = line(<path d="M12 3v12M7 10.5l5 5 5-5M3.5 15.5V19a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-3.5" />);
export const Spinner = line(<path d="M20.5 12a8.5 8.5 0 1 1-5.9-8.1" />);
export const Calendar = line(<><rect x="3.5" y="4.5" width="17" height="16.5" rx="2" /><path d="M8 2.5v4M16 2.5v4M3.5 10h17" /></>);
export const Grid = line(<><rect x="3.5" y="3.5" width="7" height="7" rx="1" /><rect x="13.5" y="3.5" width="7" height="7" rx="1" /><rect x="3.5" y="13.5" width="7" height="7" rx="1" /><rect x="13.5" y="13.5" width="7" height="7" rx="1" /></>);
export const Turn = line(<path d="M3.5 11a8.7 8.7 0 0 1 15-4.5L21 9M21 3.5V9h-5.5M20.5 13a8.7 8.7 0 0 1-15 4.5L3 15M3 20.5V15h5.5" />);
export const Page = line(<><path d="M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z" /><path d="M14 2.5V8h5.5M8.5 13h7M8.5 17h7" /></>);
export const Sheet = line(<><path d="M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z" /><path d="M14 2.5V8h5.5M8.5 13h2M13.5 13h2M8.5 17h2M13.5 17h2" /></>);
export const Screen = line(<><rect x="2.5" y="3.5" width="19" height="13" rx="2" /><path d="M8 21h8M12 16.5V21" /></>);
export const Tag = line(<><path d="M12.6 2.7A2 2 0 0 0 11.2 2.5H4.5a2 2 0 0 0-2 2v6.7a2 2 0 0 0 .6 1.4l8.5 8.5a2.3 2.3 0 0 0 3.3 0l6.2-6.2a2.3 2.3 0 0 0 0-3.3z" /><path d="M7.5 7.5v.1" /></>);
export const Gear = line(<><circle cx="12" cy="12" r="3" /><path d="M10.3 2.5h3.4l.6 2.6 1.7 1 2.6-.8 1.7 3-2 1.8v2l2 1.8-1.7 3-2.6-.8-1.7 1-.6 2.6h-3.4l-.6-2.6-1.7-1-2.6.8-1.7-3 2-1.8v-2l-2-1.8 1.7-3 2.6.8 1.7-1z" /></>);
export const Box = line(<><path d="M20.5 7.5 12 2.5l-8.5 5v9l8.5 5 8.5-5z" /><path d="M3.5 7.5 12 12.5l8.5-5M12 12.5v9" /></>);
export const House = line(<><path d="M3.5 10 12 3l8.5 7v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" /><path d="M9.5 21v-8h5v8" /></>);
export const Clock = line(<><circle cx="12" cy="12" r="9.5" /><path d="M12 6v6l4 2" /></>);
export const Eye = line(<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>);
export const Bars = line(<path d="M3.5 3.5v15a2 2 0 0 0 2 2h15M8.5 16.5v-4M13 16.5v-9M17.5 16.5V5" />);
export const Dots = line(<path d="M5 5v.1M12 5v.1M19 5v.1M5 12v.1M12 12v.1M19 12v.1M5 19v.1M12 19v.1M19 19v.1" />);
