export type CardTemplate = 'gallery' | 'research';
export type CardStatus = 'idea' | 'in-progress' | 'review' | 'done';
export type BoardImageKind = 'design' | 'reference' | 'game';
export interface BoardImage {
  id: string; image: string; kind: BoardImageKind; title?: string; note?: string;
  prompt?: string; tool?: string; url?: string;
}
export interface CardItem {
  id: string; title: string; body?: string; image?: string; alt?: string;
  prompt?: string; url?: string; linkLabel?: string; status?: CardStatus; images?: BoardImage[]; license?: string;
}
export interface CardDocument {
  format: 'mrmak-card'; version: 1; template: CardTemplate | 'board';
  title: string; summary?: string; items: CardItem[];
}
export const CARD_FORMAT: 'mrmak-card';
export const CARD_VERSION: 1;
export const CARD_MAX_BYTES: number;
export const CARD_MAX_ITEMS: number;
export const boardImageKinds: BoardImageKind[];
export const cardTemplates: CardTemplate[];
export const cardStatuses: CardStatus[];
export function localCardPath(value: unknown): boolean;
export function validateCard(value: unknown): CardDocument;
export function validateCardDraft(value: unknown): CardDocument;
export function cardSourceUrl(value: unknown): string | undefined;
export function cardText(value: CardDocument): string;
