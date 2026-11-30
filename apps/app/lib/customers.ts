import type { ComponentType } from "react";
import { FlamLogo } from "@/components/customers/flam-logo";
import type { CustomerLogoProps } from "@/components/customers/logo-props";

// Companies that use QRdx: the home page's "Used by" row. Real companies
// only, each listed with its approval. Their stories (/customers/<id>) are
// the marketing site's. To add one, add an entry here, its logo (real
// artwork, filling with currentColor) in components/customers, and its line
// in messages/en.json (home.customers.lines.<id>).

export type CustomerId = "flam";

export interface Customer {
  /** Also the story's slug, at /customers/<id>. */
  id: CustomerId;
  name: string;
  /** Inline SVG of the company's own logo. */
  logo: ComponentType<CustomerLogoProps>;
  /**
   * The switch for this customer. While it's false the company isn't on the
   * home page. Set it to true once the company has approved its story.
   */
  published: boolean;
}

export const CUSTOMERS: readonly Customer[] = [
  {
    id: "flam",
    name: "Flam",
    logo: FlamLogo,
    published: true,
  },
];

export const CUSTOMERS_PATH = "/customers";

export const customerStoryHref = (customer: Customer): string =>
  `${CUSTOMERS_PATH}/${customer.id}`;

/** The customers the site shows: those whose story is published. */
export function getPublishedCustomers(
  customers: readonly Customer[] = CUSTOMERS,
): Customer[] {
  return customers.filter((customer) => customer.published);
}
