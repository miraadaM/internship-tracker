// 	Cloud persistence


import { supabase } from "../config/supabase";
import type { Application } from "../types";
import type { StorageService } from "./storage";

// Get the client only when a cloud operation is requested.
// This keeps guest mode working when Supabase is not configured.
function getClient() {
    if (!supabase) {
        throw new Error("Supabase is not configured.");
    }

    return supabase;
}

// Get the currently authenticated user.
async function getCurrentUserId(): Promise<string> {
    const client = getClient();

    const { data, error } = await client.auth.getUser();

    if (error || !data.user) {
        throw new Error("You must be signed in.");
    }

    return data.user.id;
}

// Convert Supabase database records into our TypeScript interface.
function fromDatabaseRecord(record: any): Application {
    return {
        id: String(record.id),
        company: record.company,
        position: record.position,
        deadline: record.deadline ?? "",
        jobLink: record.job_link ?? "",
        notes: record.notes ?? "",
        status: record.status
    };
}

export const supabaseService: StorageService = {

    // Get applications belonging to the signed-in user.
    async getAll() {
        const client = getClient();
        const userId = await getCurrentUserId();

        const { data, error } = await client
            .from("applications")
            .select("*")
            .eq("user_id", userId)
            .order("created_at", { ascending: false });

        if (error) throw error;

        return (data ?? []).map(fromDatabaseRecord);
    },

    // Add an application to Supabase.
    async add(application) {
        const client = getClient();
        const userId = await getCurrentUserId();

        const { error } = await client
            .from("applications")
            .insert({
                id: application.id,
                user_id: userId,
                company: application.company,
                position: application.position,
                deadline: application.deadline || null,
                job_link: application.jobLink || null,
                notes: application.notes || null,
                status: application.status
            });

        if (error) throw error;
    },

    // Update an existing application.
    async update(id, updates) {
        const client = getClient();
        const userId = await getCurrentUserId();

        const safeUpdates: Record<string, unknown> = {};

        if (updates.company !== undefined) {
            safeUpdates.company = updates.company;
        }

        if (updates.position !== undefined) {
            safeUpdates.position = updates.position;
        }

        if (updates.deadline !== undefined) {
            safeUpdates.deadline = updates.deadline || null;
        }

        if (updates.jobLink !== undefined) {
            safeUpdates.job_link = updates.jobLink || null;
        }

        if (updates.notes !== undefined) {
            safeUpdates.notes = updates.notes;
        }

        if (updates.status !== undefined) {
            safeUpdates.status = updates.status;
        }

        const { error } = await client
            .from("applications")
            .update(safeUpdates)
            .eq("id", id)
            .eq("user_id", userId);

        if (error) throw error;
    },

    // Delete an application.
    async delete(id) {
        const client = getClient();
        const userId = await getCurrentUserId();

        const { error } = await client
            .from("applications")
            .delete()
            .eq("id", id)
            .eq("user_id", userId);

        if (error) throw error;
    },

    // Delete all applications belonging to the signed-in user.
    async clear() {
        const client = getClient();
        const userId = await getCurrentUserId();

        const { error } = await client
            .from("applications")
            .delete()
            .eq("user_id", userId);

        if (error) throw error;
    }
};
