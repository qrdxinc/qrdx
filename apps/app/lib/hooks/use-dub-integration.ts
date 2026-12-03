/**
 * Hook for Dub integration - fetch links and check connection status
 */

import * as React from "react";
import { apiFetch } from "@/lib/api-fetch";
import { withPageLocale } from "@/lib/i18n/page-locale";

interface DubLink {
  id: string;
  domain: string;
  key: string;
  url: string;
  title?: string;
  description?: string;
  qrCode?: string;
  archived: boolean;
  clicks?: number;
  createdAt: string;
}

interface CreateDubLinkInput {
  url: string;
  domain?: string;
  key?: string;
  title?: string;
  description?: string;
}

interface UseDubIntegrationReturn {
  links: DubLink[];
  isLoading: boolean;
  isMutating: boolean;
  isConnected: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  createLink: (input: CreateDubLinkInput) => Promise<DubLink>;
}

export function useDubIntegration(): UseDubIntegrationReturn {
  const [links, setLinks] = React.useState<DubLink[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isMutating, setIsMutating] = React.useState(false);
  const [isConnected, setIsConnected] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const fetchLinks = React.useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Plain fetch: a 401 here means "not connected", not "sign the user out"
      const response = await fetch("/api/integrations/dub/links", {
        headers: withPageLocale(),
      });

      if (response.status === 404 || response.status === 401) {
        // Dub integration not connected
        setIsConnected(false);
        setLinks([]);
        return;
      }

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        // The server's words, in the page's language; "" lets the form say it
        setError(typeof body?.error === "string" ? body.error : "");
        setIsConnected(false);
        setLinks([]);
        return;
      }

      const data = await response.json();
      setLinks(data.links || []);
      setIsConnected(true);
    } catch (err) {
      console.error("Error fetching Dub links:", err);
      // The form says it in the page's language
      setError("");
      setIsConnected(false);
      setLinks([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchLinks();
  }, [fetchLinks]);

  const createLink = React.useCallback(async (input: CreateDubLinkInput) => {
    setIsMutating(true);
    setError(null);

    try {
      const response = await apiFetch("/api/integrations/dub/links", {
        method: "POST",
        headers: withPageLocale({ "Content-Type": "application/json" }),
        body: JSON.stringify(input),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        // "" lets the form say it in the page's language
        throw new Error(typeof data?.error === "string" ? data.error : "");
      }

      const data = await response.json();
      const link = data.link as DubLink;
      setLinks((currentLinks) => [link, ...currentLinks]);
      setIsConnected(true);
      return link;
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message) setError(message);
      throw new Error(message);
    } finally {
      setIsMutating(false);
    }
  }, []);

  return {
    links,
    isLoading,
    isMutating,
    isConnected,
    error,
    refetch: fetchLinks,
    createLink,
  };
}
