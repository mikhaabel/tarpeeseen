"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import {
  INITIAL_ORGANIZATIONS,
  INITIAL_NEEDS,
  INITIAL_PLEDGES,
  INITIAL_POSTI_CODES,
} from "./mockData";
import {
  DeliveryMethod,
  NeedCategory,
  NeedItem,
  NeedUrgency,
  Organization,
  Pledge,
  PostiCodeItem,
} from "./types";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "./supabase/client";

interface CreatePledgeInput {
  needId: string;
  orgId: string;
  donorName: string;
  donorEmail: string;
  quantity: number;
  deliveryMethod: DeliveryMethod;
  deliveryNote?: string;
}

interface AddNeedInput {
  orgId: string;
  title: string;
  description: string;
  category: NeedCategory;
  quantityNeeded: number;
  urgency: NeedUrgency;
}

interface TarpeeseenContextValue {
  organizations: Organization[];
  needs: NeedItem[];
  pledges: Pledge[];
  postiCodes: PostiCodeItem[];
  isHydrated: boolean;
  isSupabaseMode: boolean;
  dataError: string | null;
  user: User | null;
  memberOrgIds: string[];
  refreshData: () => Promise<void>;
  signInWithMagicLink: (email: string) => Promise<{ error?: string }>;
  signInWithPassword: (
    email: string,
    password: string
  ) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  createPledge: (input: CreatePledgeInput) => Promise<Pledge>;
  addNeed: (input: AddNeedInput) => Promise<NeedItem>;
  addPostiCodes: (orgId: string, rawCodes: string[]) => Promise<{ added: number }>;
  deletePostiCode: (codeId: string) => Promise<void>;
  markPledgeDelivered: (pledgeId: string) => Promise<void>;
  cancelPledge: (pledgeId: string) => Promise<void>;
  resetDemoData: () => void;
}

const TarpeeseenContext = createContext<TarpeeseenContextValue | null>(null);

const STORAGE_KEY_NEEDS = "tarpeeseen_espoo_needs_v1";
const STORAGE_KEY_PLEDGES = "tarpeeseen_espoo_pledges_v1";
const STORAGE_KEY_POSTI = "tarpeeseen_espoo_posti_v1";

function generatePostiCode(): string {
  const part1 = Math.floor(1000 + Math.random() * 9000);
  const part2 = Math.floor(1000 + Math.random() * 9000);
  return `HP-${part1}-${part2}`;
}

function mapOrgRow(row: Record<string, unknown>): Organization {
  const verified = Boolean(row.verified);
  const rawStatus = row.status;
  const status: Organization["status"] =
    rawStatus === "pending" ||
    rawStatus === "verified" ||
    rawStatus === "rejected" ||
    rawStatus === "suspended"
      ? rawStatus
      : verified
      ? "verified"
      : "pending";

  return {
    id: String(row.id),
    name: String(row.name),
    yTunnus: String(row.y_tunnus),
    district: String(row.district),
    address: String(row.address),
    postalCode: String(row.postal_code),
    municipality: String(row.municipality ?? "Espoo"),
    lat: Number(row.lat),
    lng: Number(row.lng),
    openingHours: String(row.opening_hours),
    contactEmail: String(row.contact_email),
    description: String(row.description),
    postiContractId: String(row.posti_contract_id),
    verified,
    status,
  };
}

function mapNeedRow(row: Record<string, unknown>): NeedItem {
  return {
    id: String(row.id),
    orgId: String(row.org_id),
    title: String(row.title),
    description: String(row.description),
    category: row.category as NeedCategory,
    quantityNeeded: Number(row.quantity_needed),
    quantityPromised: Number(row.quantity_promised),
    urgency: row.urgency as NeedUrgency,
    createdAt: String(row.created_at),
  };
}

function mapPledgeRow(row: Record<string, unknown>): Pledge {
  return {
    id: String(row.id),
    needId: String(row.need_id),
    orgId: String(row.org_id),
    donorName: String(row.donor_name),
    donorEmail: String(row.donor_email),
    quantity: Number(row.quantity),
    deliveryMethod: row.delivery_method as DeliveryMethod,
    postiCode: row.posti_code ? String(row.posti_code) : undefined,
    deliveryNote: row.delivery_note ? String(row.delivery_note) : undefined,
    cancelToken: row.cancel_token ? String(row.cancel_token) : undefined,
    reminderSentAt: row.reminder_sent_at
      ? String(row.reminder_sent_at)
      : undefined,
    expiresAt: row.expires_at ? String(row.expires_at) : undefined,
    autoExpiredAt: row.auto_expired_at
      ? String(row.auto_expired_at)
      : undefined,
    status: row.status as Pledge["status"],
    createdAt: String(row.created_at),
  };
}

function mapPostiCodeRow(row: Record<string, unknown>): PostiCodeItem {
  return {
    id: String(row.id),
    orgId: String(row.org_id),
    code: String(row.code),
    status: row.status === "assigned" ? "assigned" : "available",
    pledgeId: row.pledge_id ? String(row.pledge_id) : undefined,
    createdAt: String(row.created_at),
  };
}

export function TarpeeseenProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [organizations, setOrganizations] = useState<Organization[]>(
    INITIAL_ORGANIZATIONS
  );
  const [needs, setNeeds] = useState<NeedItem[]>(INITIAL_NEEDS);
  const [pledges, setPledges] = useState<Pledge[]>(INITIAL_PLEDGES);
  const [postiCodes, setPostiCodes] =
    useState<PostiCodeItem[]>(INITIAL_POSTI_CODES);
  const [isHydrated, setIsHydrated] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [memberOrgIds, setMemberOrgIds] = useState<string[]>([]);

  const supabase = getSupabaseBrowserClient();

  const loadSupabaseData = useCallback(
    async (currentUser: User | null) => {
      if (!supabase) return;
      setDataError(null);

      const [orgsRes, needsRes] = await Promise.all([
        supabase
          .from("organizations")
          .select("*")
          .order("municipality")
          .order("district"),
        supabase
          .from("needs")
          .select("*")
          .order("created_at", { ascending: false }),
      ]);

      if (orgsRes.error) {
        setDataError(`organizations: ${orgsRes.error.message}`);
      } else if (orgsRes.data && orgsRes.data.length > 0) {
        setOrganizations(orgsRes.data.map(mapOrgRow));
      }

      if (needsRes.error) {
        setDataError(`needs: ${needsRes.error.message}`);
      } else if (needsRes.data) {
        setNeeds(needsRes.data.map(mapNeedRow));
      }

      if (currentUser) {
        const [membersRes, pledgesRes, postiRes] = await Promise.all([
          supabase
            .from("org_members")
            .select("org_id")
            .eq("user_id", currentUser.id),
          supabase
            .from("pledges")
            .select("*")
            .order("created_at", { ascending: false }),
          supabase
            .from("posti_codes")
            .select("*")
            .order("created_at", { ascending: true }),
        ]);

        if (membersRes.error) {
          setDataError(`org_members: ${membersRes.error.message}`);
        }
        setMemberOrgIds(
          membersRes.data?.map((m) => String(m.org_id)) ?? []
        );
        setPledges(pledgesRes.data ? pledgesRes.data.map(mapPledgeRow) : []);
        setPostiCodes(
          postiRes.data ? postiRes.data.map(mapPostiCodeRow) : []
        );
      } else {
        setMemberOrgIds([]);
        setPledges([]);
        setPostiCodes([]);
      }
    },
    [supabase]
  );

  const refreshData = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getUser();
    const currentUser = data.user ?? null;
    setUser(currentUser);
    await loadSupabaseData(currentUser);
  }, [supabase, loadSupabaseData]);

  useEffect(() => {
    if (!supabase) {
      try {
        const savedNeeds = localStorage.getItem(STORAGE_KEY_NEEDS);
        const savedPledges = localStorage.getItem(STORAGE_KEY_PLEDGES);
        const savedPosti = localStorage.getItem(STORAGE_KEY_POSTI);
        if (savedNeeds) setNeeds(JSON.parse(savedNeeds));
        if (savedPledges) setPledges(JSON.parse(savedPledges));
        if (savedPosti) setPostiCodes(JSON.parse(savedPosti));
      } catch {
        // Fallback to initial data
      } finally {
        setIsHydrated(true);
      }
      return;
    }

    let mounted = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      setUser(data.user ?? null);
      loadSupabaseData(data.user ?? null).finally(() => {
        if (mounted) setIsHydrated(true);
      });
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        const nextUser = session?.user ?? null;
        setUser(nextUser);
        loadSupabaseData(nextUser);
      }
    );

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [supabase, loadSupabaseData]);

  useEffect(() => {
    if (!isHydrated || isSupabaseConfigured) return;
    try {
      localStorage.setItem(STORAGE_KEY_NEEDS, JSON.stringify(needs));
      localStorage.setItem(STORAGE_KEY_PLEDGES, JSON.stringify(pledges));
      localStorage.setItem(STORAGE_KEY_POSTI, JSON.stringify(postiCodes));
    } catch {
      // Ignore storage write errors
    }
  }, [needs, pledges, postiCodes, isHydrated]);

  const signInWithMagicLink = async (email: string) => {
    if (!supabase) {
      return { error: "Supabase ei ole vielä kytketty." };
    }
    const redirectTo =
      typeof window !== "undefined"
        ? `${window.location.origin}/auth/callback`
        : undefined;

    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: redirectTo },
    });

    if (error) {
      return { error: error.message };
    }
    return {};
  };

  const signInWithPassword = async (email: string, password: string) => {
    if (!supabase) {
      return { error: "Supabase ei ole vielä kytketty." };
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      return { error: error.message };
    }
    return {};
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setMemberOrgIds([]);
    setPledges([]);
  };

  const createPledge = async (input: CreatePledgeInput): Promise<Pledge> => {
    if (supabase) {
      const { data, error } = await supabase.rpc("create_pledge", {
        p_need_id: input.needId,
        p_org_id: input.orgId,
        p_donor_name: input.donorName,
        p_donor_email: input.donorEmail,
        p_quantity: input.quantity,
        p_delivery_method: input.deliveryMethod,
        p_delivery_note: input.deliveryNote ?? null,
      });

      if (error || !data) {
        throw new Error(error?.message ?? "Lupauksen tallennus epäonnistui");
      }

      const created = mapPledgeRow(data as Record<string, unknown>);
      setNeeds((prev) =>
        prev.map((item) =>
          item.id === input.needId
            ? {
                ...item,
                quantityPromised: item.quantityPromised + input.quantity,
              }
            : item
        )
      );
      if (user) {
        setPledges((prev) => [created, ...prev]);
      }
      return created;
    }

    const pledgeId = `pledge-${Date.now()}`;
    let assignedPostiCode: string | undefined;
    let assignedCodeItemId: string | undefined;

    if (input.deliveryMethod === "posti") {
      const availableCode = postiCodes.find(
        (c) => c.orgId === input.orgId && c.status === "available"
      );
      if (availableCode) {
        assignedPostiCode = availableCode.code;
        assignedCodeItemId = availableCode.id;
      } else {
        const org = organizations.find((o) => o.id === input.orgId);
        assignedPostiCode = org?.postiContractId ?? generatePostiCode();
      }
    }

    const newPledge: Pledge = {
      id: pledgeId,
      needId: input.needId,
      orgId: input.orgId,
      donorName: input.donorName.trim(),
      donorEmail: input.donorEmail.trim(),
      quantity: input.quantity,
      deliveryMethod: input.deliveryMethod,
      postiCode: assignedPostiCode,
      deliveryNote: input.deliveryNote?.trim() || undefined,
      cancelToken:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `demo-${Date.now()}`,
      status: "promised",
      createdAt: new Date().toISOString(),
    };

    if (assignedCodeItemId) {
      setPostiCodes((prev) =>
        prev.map((c) =>
          c.id === assignedCodeItemId
            ? { ...c, status: "assigned", pledgeId }
            : c
        )
      );
    }

    setPledges((prev) => [newPledge, ...prev]);
    setNeeds((prev) =>
      prev.map((item) =>
        item.id === input.needId
          ? {
              ...item,
              quantityPromised: item.quantityPromised + input.quantity,
            }
          : item
      )
    );

    return newPledge;
  };

  const addNeed = async (input: AddNeedInput): Promise<NeedItem> => {
    if (supabase) {
      const { data, error } = await supabase
        .from("needs")
        .insert({
          org_id: input.orgId,
          title: input.title.trim(),
          description: input.description.trim(),
          category: input.category,
          quantity_needed: input.quantityNeeded,
          urgency: input.urgency,
        })
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(error?.message ?? "Tarpeen julkaisu epäonnistui");
      }

      const created = mapNeedRow(data as Record<string, unknown>);
      setNeeds((prev) => [created, ...prev]);
      return created;
    }

    const newNeed: NeedItem = {
      id: `need-${Date.now()}`,
      orgId: input.orgId,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      quantityNeeded: input.quantityNeeded,
      quantityPromised: 0,
      urgency: input.urgency,
      createdAt: new Date().toISOString(),
    };

    setNeeds((prev) => [newNeed, ...prev]);
    return newNeed;
  };

  const markPledgeDelivered = async (pledgeId: string) => {
    if (supabase) {
      const { error } = await supabase
        .from("pledges")
        .update({ status: "delivered" })
        .eq("id", pledgeId);
      if (error) {
        throw new Error(error.message);
      }
    }

    setPledges((prev) =>
      prev.map((p) => (p.id === pledgeId ? { ...p, status: "delivered" } : p))
    );
  };

  const cancelPledge = async (pledgeId: string) => {
    const target = pledges.find((p) => p.id === pledgeId);
    if (!target || target.status === "cancelled") return;

    if (supabase) {
      const { error } = await supabase.rpc("cancel_pledge", {
        p_pledge_id: pledgeId,
      });
      if (error) {
        throw new Error(error.message);
      }
    }

    setPledges((prev) =>
      prev.map((p) => (p.id === pledgeId ? { ...p, status: "cancelled" } : p))
    );
    setPostiCodes((prev) =>
      prev.map((c) =>
        c.pledgeId === pledgeId
          ? { ...c, status: "available", pledgeId: undefined }
          : c
      )
    );
    setNeeds((prev) =>
      prev.map((item) =>
        item.id === target.needId
          ? {
              ...item,
              quantityPromised: Math.max(
                0,
                item.quantityPromised - target.quantity
              ),
            }
          : item
      )
    );
  };

  const addPostiCodes = async (
    orgId: string,
    rawCodes: string[]
  ): Promise<{ added: number }> => {
    const cleaned = Array.from(
      new Set(rawCodes.map((c) => c.trim().toUpperCase()).filter(Boolean))
    );
    if (cleaned.length === 0) return { added: 0 };

    if (supabase) {
      const existingSet = new Set(
        postiCodes.filter((c) => c.orgId === orgId).map((c) => c.code)
      );
      const toInsert = cleaned.filter((c) => !existingSet.has(c));
      if (toInsert.length === 0) return { added: 0 };

      const { data, error } = await supabase
        .from("posti_codes")
        .insert(toInsert.map((code) => ({ org_id: orgId, code })))
        .select("*");

      if (error) {
        throw new Error(error.message);
      }

      const inserted = (data ?? []).map(mapPostiCodeRow);
      setPostiCodes((prev) => [...prev, ...inserted]);
      return { added: inserted.length };
    }

    const existingSet = new Set(
      postiCodes.filter((c) => c.orgId === orgId).map((c) => c.code)
    );
    const toAdd: PostiCodeItem[] = cleaned
      .filter((code) => !existingSet.has(code))
      .map((code, idx) => ({
        id: `pc-${Date.now()}-${idx}`,
        orgId,
        code,
        status: "available",
        createdAt: new Date().toISOString(),
      }));

    if (toAdd.length > 0) {
      setPostiCodes((prev) => [...prev, ...toAdd]);
    }
    return { added: toAdd.length };
  };

  const deletePostiCode = async (codeId: string) => {
    if (supabase) {
      const { error } = await supabase
        .from("posti_codes")
        .delete()
        .eq("id", codeId);
      if (error) {
        throw new Error(error.message);
      }
    }
    setPostiCodes((prev) => prev.filter((c) => c.id !== codeId));
  };

  const resetDemoData = () => {
    if (isSupabaseConfigured) return;
    setNeeds(INITIAL_NEEDS);
    setPledges(INITIAL_PLEDGES);
    setPostiCodes(INITIAL_POSTI_CODES);
    try {
      localStorage.removeItem(STORAGE_KEY_NEEDS);
      localStorage.removeItem(STORAGE_KEY_PLEDGES);
      localStorage.removeItem(STORAGE_KEY_POSTI);
    } catch {
      // Ignore
    }
  };

  return (
    <TarpeeseenContext.Provider
      value={{
        organizations,
        needs,
        pledges,
        postiCodes,
        isHydrated,
        isSupabaseMode: isSupabaseConfigured,
        dataError,
        user,
        memberOrgIds,
        refreshData,
        signInWithMagicLink,
        signInWithPassword,
        signOut,
        createPledge,
        addNeed,
        addPostiCodes,
        deletePostiCode,
        markPledgeDelivered,
        cancelPledge,
        resetDemoData,
      }}
    >
      {children}
    </TarpeeseenContext.Provider>
  );
}

export function useTarpeeseen() {
  const ctx = useContext(TarpeeseenContext);
  if (!ctx) {
    throw new Error("useTarpeeseen must be used inside TarpeeseenProvider");
  }
  return ctx;
}
