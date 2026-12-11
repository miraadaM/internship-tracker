import type { Application } from "../types";

import { localStorageService } from "./localStorageService";
import { supabaseService } from "./supabaseService";
import { isSupabaseConfigured } from "../config/supabase";

export interface StorageService {

  getAll(): Promise<Application[]>;

  add(application: Application): Promise<void>;

  update(
    id: string,
    updates: Partial<Application>
  ): Promise<void>;

  delete(id: string): Promise<void>;

  clear(): Promise<void>;
}

export function getStorageService(
  isAuthenticated: boolean
): StorageService {

  if (isAuthenticated && isSupabaseConfigured) {
    return supabaseService;
  }

  return localStorageService;
}