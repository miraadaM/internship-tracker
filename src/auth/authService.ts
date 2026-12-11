// Sign-in, sign-out, session management

import { supabase } from "../config/supabase";

export async function signUp(
    email: string,
    password: string
) {
    if (!supabase) throw new Error("Cloud sync unavailable");

    const { data, error } = await supabase.auth.signUp({
        email,
        password
    });

    if (error) throw error;

    return data;
}

export async function signIn(
    email: string,
    password: string
) {
    if (!supabase) throw new Error("Cloud sync unavailable");

    const { data, error } =
        await supabase.auth.signInWithPassword({
            email,
            password
        });

    if (error) throw error;

    return data;
}

export async function signOut() {
    if (!supabase) return;

    const { error } = await supabase.auth.signOut({
        scope: "local"
    });

    if (error) throw error;
}