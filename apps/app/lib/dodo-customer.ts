import "server-only";

import type { user } from "@repo/database/schema";
import { isDodoConfigured } from "@/lib/billing-provider";
import { dodo } from "@/lib/dodo";
import { logError } from "@/lib/shared";

/** Customers listed for one email; Dodo's page size is 20. */
const CUSTOMER_LIST_LIMIT = 20;

export interface DodoCustomer {
  customer_id: string;
  email: string;
  name: string;
}

function userIdOf(customer: {
  metadata?: Record<string, unknown> | null;
}): string | null {
  const value = customer.metadata?.user_id;
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * The Dodo customer for this user account: matched by metadata.user_id
 * (the same key Polar stores as external_id), else by email, else created.
 * Null when Dodo isn't configured or the call fails.
 */
export async function getOrCreateDodoCustomer(
  userRecord: typeof user.$inferSelect,
): Promise<DodoCustomer | null> {
  if (!isDodoConfigured()) return null;
  if (!(userRecord.id && userRecord.email)) return null;
  try {
    let seen = 0;
    let emailMatch: DodoCustomer | null = null;
    for await (const customer of dodo.customers.list({
      email: userRecord.email,
      page_size: CUSTOMER_LIST_LIMIT,
    })) {
      seen += 1;
      if (seen > CUSTOMER_LIST_LIMIT) break;
      if (userIdOf(customer) === userRecord.id) {
        return {
          customer_id: customer.customer_id,
          email: customer.email,
          name: customer.name,
        };
      }
      if (!emailMatch && customer.email === userRecord.email) {
        emailMatch = {
          customer_id: customer.customer_id,
          email: customer.email,
          name: customer.name,
        };
      }
    }
    if (emailMatch) {
      await dodo.customers.update(emailMatch.customer_id, {
        metadata: { user_id: userRecord.id },
      });
      return emailMatch;
    }
    const created = await dodo.customers.create({
      email: userRecord.email,
      name: userRecord.name || userRecord.email,
      metadata: { user_id: userRecord.id },
    });
    return {
      customer_id: created.customer_id,
      email: created.email,
      name: created.name,
    };
  } catch (error) {
    logError(error as Error, {
      action: "createDodoCustomer",
      user: userRecord.id,
    });
    return null;
  }
}

/** The Dodo customer id for a signed-in user, if one exists. */
export async function dodoCustomerIdForUser(options: {
  userId: string;
  email: string;
}): Promise<string | null> {
  if (!isDodoConfigured()) return null;
  if (!(options.userId && options.email)) return null;
  try {
    let seen = 0;
    for await (const customer of dodo.customers.list({
      email: options.email,
      page_size: CUSTOMER_LIST_LIMIT,
    })) {
      seen += 1;
      if (seen > CUSTOMER_LIST_LIMIT) break;
      if (userIdOf(customer) === options.userId) return customer.customer_id;
    }
    return null;
  } catch (error) {
    logError(error as Error, { action: "dodoCustomerIdForUser" });
    return null;
  }
}

/** Best-effort email update on the Dodo customer. */
export async function updateDodoCustomerEmail(
  customerId: string,
  email: string,
): Promise<"updated" | "failed"> {
  if (!isDodoConfigured()) return "failed";
  try {
    await dodo.customers.update(customerId, { email });
    return "updated";
  } catch (error) {
    logError(error as Error, { action: "updateDodoCustomerEmail" });
    return "failed";
  }
}
