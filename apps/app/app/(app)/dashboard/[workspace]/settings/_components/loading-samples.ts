import type { WorkspaceRole } from "@/lib/permissions";

/**
 * Sample data for the workspace settings pages' loading.tsx files: a team
 * in use, shaped like the docs' Harbor Lane Coffee workspace (four people,
 * one of each role). A skeleton never shows these words, only their
 * length, so each page's skeleton is the size of the page it stands for.
 */

const DAY = 86_400_000;

/** A time `days` ago, for joined, created and last-used dates. */
export const daysAgo = (days: number) => new Date(Date.now() - days * DAY);

export const SAMPLE_WORKSPACE = {
  id: "sample",
  name: "Harbor Lane Coffee",
  slug: "harbor-lane-coffee",
  logo: null,
};

export const SAMPLE_PEOPLE: {
  id: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  joined: number;
  twoFactor: boolean;
}[] = [
  {
    id: "sample-noor",
    name: "Noor Castellanos",
    email: "noor@harborlane.example",
    role: "owner",
    joined: 140,
    twoFactor: true,
  },
  {
    id: "sample-teo",
    name: "Teo Lindgren",
    email: "teo@harborlane.example",
    role: "admin",
    joined: 96,
    twoFactor: true,
  },
  {
    id: "sample-ravi",
    name: "Ravi Okonkwo",
    email: "ravi@harborlane.example",
    role: "member",
    joined: 41,
    twoFactor: false,
  },
  {
    id: "sample-june",
    name: "June Abara",
    email: "june@harborlane.example",
    role: "viewer",
    joined: 12,
    twoFactor: false,
  },
];

/** The owner looking at the page. */
export const SAMPLE_VIEWER = SAMPLE_PEOPLE[0] as (typeof SAMPLE_PEOPLE)[number];
