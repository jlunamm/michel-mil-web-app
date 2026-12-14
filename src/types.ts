export type Status = 'visitado' | 'pendiente';

export interface Category {
  id: string; name: string; description: string; order: number;
  createdAt: string; updatedAt: string; deleted: boolean;
}

/** A ranking criterion (Cocina, Servicio…). weight is a percentage (30 = 30 %). */
export interface Criterion {
  id: string; name: string; weight: number; description: string; order: number;
  createdAt: string; updatedAt: string; deleted: boolean;
}

export interface Restaurant {
  id: string;
  name: string;
  status: Status;
  categoryId: string; // '' = no category
  province: string; city: string; country: string;
  address: string;
  lat: number | null; lng: number | null; // null = location missing
  manualScore: number | null; // overall score typed directly (when there is no breakdown)
  scores: Record<string, number>; // criterion id → 0..10
  michelin: string; repsol: string; // '' or one of MICHELIN / REPSOL
  isNew: boolean; terrace: boolean;
  price: number | null; // average ticket per person (€)
  dishes: string; tastingMenu: string; pairing: string; group: string; chef: string;
  occasion: string; lastVisit: string; /* yyyy-mm-dd or '' */ companions: string;
  realCost: number | null; notes: string;
  createdAt: string; updatedAt: string; deleted: boolean;
}

export interface Dataset { restaurants: Restaurant[]; categories: Category[]; criteria: Criterion[] }

/** A pending change waiting to be sent to the Google Sheet. */
export type Op =
  | { kind: 'restaurant'; row: Restaurant }
  | { kind: 'category'; row: Category }
  | { kind: 'criterion'; row: Criterion };

export interface Connection { url: string; token: string }

export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error' | 'ok';
