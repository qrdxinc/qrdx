"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  EMPTY_BRAND_POLICY,
  type WorkspaceBrandPolicy,
} from "@/lib/brand-kit/types";

const BrandKitContext = createContext<WorkspaceBrandPolicy>(EMPTY_BRAND_POLICY);

/** The open workspace's Brand Kit, loaded once for the editor and builder. */
export function BrandKitProvider({ children }: { children: ReactNode }) {
  const [policy, setPolicy] =
    useState<WorkspaceBrandPolicy>(EMPTY_BRAND_POLICY);

  useEffect(() => {
    let cancelled = false;
    void import("@/actions/brand-kit")
      .then(({ getWorkspaceBrandPolicy }) => getWorkspaceBrandPolicy())
      .then((next) => {
        if (!cancelled) setPolicy(next);
      })
      .catch(() => {
        if (!cancelled) setPolicy(EMPTY_BRAND_POLICY);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(() => policy, [policy]);
  return (
    <BrandKitContext.Provider value={value}>
      {children}
    </BrandKitContext.Provider>
  );
}

export function useBrandPolicy(): WorkspaceBrandPolicy {
  return useContext(BrandKitContext);
}
