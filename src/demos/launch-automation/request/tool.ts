import type { Field, Tool } from '../../weedy/engine/types';

const JOB = 'store_request';

const only = <T>(from: Readonly<Record<string, T>>, names: readonly string[]): Record<string, T> =>
  Object.fromEntries(names.map((name) => [name, from[name]!]));

export function pickTool(weedy: Tool): Tool {
  const { home, [JOB]: request } = weedy.screens as { home: Tool['screens'][string]; store_request: Tool['screens'][string] };
  const fields: Record<string, Field> = only(home.fields, ['option', 'case']);
  return {
    options: only(weedy.options, ['menu', 'request_type', 'timezone']),
    screens: {
      home: {
        ...home,
        fields,
        layout: home.layout.filter(({ field }) => !field || field in fields),
        next: [{ to: JOB, when: { field: 'home.option', is: JOB } }, { to: 'end' }],
      },
      [JOB]: request,
    },
    steps: only(weedy.steps, ['save_store_request']),
  };
}
