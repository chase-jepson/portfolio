export type RequestType = 'new' | 'pause' | 'unpause' | 'deactivate' | 'reactivate';

export interface RequestPlan {
  title: string;
  order?: string;
  requested: string;
  finished: string;
  ask: string;
  confirm?: string;
  outcome: string;
  isDelivery: boolean;
}

export const REQUESTS: Readonly<Record<RequestType, RequestPlan>> = {
  new: {
    title: 'New Instance Request',
    requested: 'Requested',
    finished: 'Live',
    ask: 'Hi DevOps, please create a new instance for {address}.',
    outcome: 'live',
    isDelivery: true,
  },
  pause: {
    title: 'Pause instance',
    order: 'Please PAUSE this instance.',
    requested: 'Pause Requested',
    finished: 'Paused',
    ask: 'Hi DevOps, please PAUSE {address}.',
    outcome: 'paused',
    isDelivery: false,
  },
  unpause: {
    title: 'Unpause instance',
    order: 'Please UNPAUSE this instance.',
    requested: 'Unpause Requested',
    finished: 'Live',
    ask: 'Hi DevOps, please UNPAUSE {address}.',
    outcome: 'live again',
    isDelivery: false,
  },
  deactivate: {
    title: 'Deactivate instance',
    order: 'Please DEACTIVATE this instance. DO NOT DEACTIVATE BEFORE THE DUE DATE.',
    requested: 'Deactivation Requested',
    finished: 'Deactivated',
    ask: 'Hi DevOps, please DEACTIVATE {address}.',
    confirm: '@Nadia Voss and @Ada Quill, please confirm.',
    outcome: 'deactivated',
    isDelivery: false,
  },
  reactivate: {
    title: 'Reactivate Instance',
    requested: 'Reactivation Requested',
    finished: 'Live',
    ask: 'Hi DevOps, please REACTIVATE {address}.',
    outcome: 'live again',
    isDelivery: true,
  },
};
