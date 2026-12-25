import type { Course } from '../types';
import { analytics } from './analytics';
import { compliance } from './compliance';
import { retail } from './retail';

export const courses: readonly Course[] = [analytics, retail, compliance];
