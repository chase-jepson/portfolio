export interface Message {
  readonly id: number;
  readonly text: string;
  readonly isError?: boolean;
}

export const say = (last: Message | undefined, text: string, isError = false): Message => ({ id: (last?.id ?? 0) + 1, text, isError });
