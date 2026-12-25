import { calendar } from './calendar';
import { jira } from './jira';
import { rocketlane } from './rocketlane';
import { salesforce } from './salesforce';
import { slack } from './slack';
import type { Tool } from './window';
import { zapier } from './zapier';

export const TOOLS: readonly Tool[] = [rocketlane, salesforce, jira, calendar, zapier, slack];
