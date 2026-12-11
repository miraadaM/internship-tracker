
import type { Application } from "../types";
import type { StorageService } from "./storage";

// Guest persistence
const STORAGE_KEY = "internship-tracker-applications";

function readApplications(): Application[] {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return [];

    const applications: unknown = JSON.parse(saved);

    if (!Array.isArray(applications)) {
        throw new Error("Invalid saved applications.");
    }

    return applications as Application[];
}

function writeApplications(applications: Application[]): void {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(applications)
    );
}

export const localStorageService: StorageService = {

    async getAll() {
        return readApplications();
    },

    async add(application) {
        const applications = readApplications();

        applications.push(application);

        writeApplications(applications);
    },

    async update(id, updates) {
        const applications = readApplications();

        const updated = applications.map(app =>
            app.id === id
                ? { ...app, ...updates, id: app.id }
                : app
        );

        writeApplications(updated);
    },

    async delete(id) {
        const applications = readApplications();

        const updated = applications.filter(
            app => app.id !== id
        );

        writeApplications(updated);
    },

    async clear() {
        localStorage.removeItem(STORAGE_KEY);
    }
};
