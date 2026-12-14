import { createContext, useContext } from 'react';
import type { Category, Criterion, Dataset, Restaurant } from './types';
import type { Ranked } from './lib/ranking';

export type Screen = 'ranking' | 'pending' | 'map' | 'guide' | 'detail' | 'form' | 'settings' | 'categories' | 'criteria';
export type Chip = 'all' | 'noloc' | 'michelin' | 'repsol' | 'new';

export interface Filters { q: string; chip: Chip; categoryId: string; province: string }

export interface FormState {
  mode: 'new' | 'edit';
  draft: Restaurant;
  scoreMode: 'direct' | 'criteria';
  more: boolean; // "Más detalles" open
  back: Screen;
}

/** The full-screen map used to choose a restaurant's exact location. */
export interface PickerState {
  target: 'form' | 'restaurant'; // fill the open form, or save straight into an existing restaurant
  restaurantId?: string;
  query: string; // first search (the restaurant's name and town)
}

export interface Toast { text: string; undo?: () => void; error?: boolean }

export interface UI {
  screen: Screen;
  history: Screen[]; // for the back buttons
  filters: Filters;
  detailId: string;
  form: FormState | null;
  picker: PickerState | null;
  toast: Toast | null;
  mapFilter: 'all' | 'visitado' | 'pendiente';
  mapCategory: string; // '' = all, '-' = without category, else a category id
}

export interface Ctx {
  data: Dataset;
  ranked: Map<string, Ranked>;
  criteria: Criterion[];
  categories: Category[];
  catName: (id: string) => string;
  ui: UI;
  setUI: (patch: Partial<UI>) => void;
  go: (s: Screen) => void; // open a screen (remembers where we came from)
  tab: (s: Screen) => void; // switch bottom tab (clears the history)
  back: () => void;
  toast: (t: Toast) => void;
  openDetail: (id: string) => void;
  openForm: (r?: Restaurant) => void;
  openPicker: (p: PickerState) => void;
}

export const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);
