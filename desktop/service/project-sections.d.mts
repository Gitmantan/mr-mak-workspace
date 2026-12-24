import type { WorkspaceEntity, WorkspaceStep } from '../../src/types'
export interface ProjectSection { key: string; name: string; viewer: 'board' | 'notes' | 'card'; template: string; one: string; add: string }
export const PROJECT_SECTIONS: ProjectSection[];
export function sectionOf(step: WorkspaceStep | null | undefined): ProjectSection | undefined;
export function itemDate(id: string): string | null;
