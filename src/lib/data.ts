import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";

type T = "trades" | "accounts" | "daily_journals" | "notes";
const orderCol: Record<T, string> = {
  trades: "trade_date",
  accounts: "created_at",
  daily_journals: "journal_date",
  notes: "updated_at",
};

export function useRows<K extends T>(table: K) {
  return useQuery({
    queryKey: [table],
    queryFn: async () => {
      const { data, error } = await supabase
        .from(table)
        .select("*")
        .order(orderCol[table], { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Tables<K>[];
    },
  });
}

export function useSave<K extends T>(table: K) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (
      row: Partial<Record<keyof TablesInsert<K>, unknown>> & { id?: string | undefined },
    ): Promise<Tables<K> | null> => {
      const { id, ...rest } = row as { id?: string } & Record<string, unknown>;
      if (!id && !rest["user_id"]) {
        const { data: authData } = await supabase.auth.getUser();
        if (authData.user) {
          rest["user_id"] = authData.user.id;
        }
      }
      const q = id
        ? supabase
            .from(table)
            .update(rest as never)
            .eq("id" as never, id as never)
            .select()
            .maybeSingle()
        : supabase
            .from(table)
            .insert(rest as never)
            .select()
            .maybeSingle();
      const { data, error } = await q;
      if (error) throw error;
      return (data as Tables<K>) ?? null;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [table] });
      toast.success("Saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRemove(table: T) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from(table)
        .delete()
        .eq("id" as never, id as never);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [table] });
      toast.success("Deleted");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUser() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return null;
      let { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", data.user.id)
        .maybeSingle();
      if (!profile) {
        // Fallback: create profile if database trigger was delayed or missing
        const newProfile = {
          id: data.user.id,
          email: data.user.email ?? null,
          full_name:
            (data.user.user_metadata?.["full_name"] as string | undefined) ??
            (data.user.user_metadata?.["name"] as string | undefined) ??
            null,
          avatar_url: (data.user.user_metadata?.["avatar_url"] as string | undefined) ?? null,
        };
        const { data: created } = await supabase
          .from("profiles")
          .insert(newProfile)
          .select()
          .maybeSingle();
        if (created) profile = created;
      }
      return { user: data.user, profile };
    },
  });
}

const KEY = "dfx-active-account";
export function useActiveAccount() {
  const [id, setId] = useState<string>("all");
  useEffect(() => {
    setId(localStorage.getItem(KEY) ?? "all");
    const h = () => setId(localStorage.getItem(KEY) ?? "all");
    window.addEventListener("dfx-account", h);
    return () => window.removeEventListener("dfx-account", h);
  }, []);
  const set = (v: string) => {
    localStorage.setItem(KEY, v);
    window.dispatchEvent(new Event("dfx-account"));
  };
  return [id, set] as const;
}

export function useScopedTrades() {
  const q = useRows("trades");
  const [acct] = useActiveAccount();
  const data = (q.data ?? []).filter((t: any) => acct === "all" || t.account_id === acct);
  return { ...q, data };
}
