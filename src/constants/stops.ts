export type StopStatus = "open" | "planned";

export interface Stop {
  id: string;
  label: string;
  to: string;
  status: StopStatus;
  /** One-line description shown in the home tools directory. */
  blurb: string;
}

export interface Line {
  id: string;
  name: string;
  stops: Stop[];
}

/**
 * The site's tools, in the order the navbar lists them. Open stops are routes that exist today,
 * planned stops are tools that have not been built yet.
 * Add a new tool by appending a stop here; the navbar, the tools directory and the footer follow.
 */
const TOOL_STOPS = [
  {
    id: "home",
    label: "Home",
    to: "/",
    status: "open",
    blurb: "Where every route starts."
  },
  {
    id: "shorten",
    label: "Shorten",
    to: "/shorten",
    status: "open",
    blurb: "Turn a long link into a short one."
  },
  {
    id: "paste",
    label: "Paste",
    to: "/pastebin",
    status: "open",
    blurb: "Share text and code snippets."
  },
  {
    id: "upload",
    label: "Upload",
    to: "/upload",
    status: "open",
    blurb: "Upload and share files."
  }
] as const satisfies readonly Stop[];

/** A tool's stop id, e.g. for titling its route with the stop's label. */
export type ToolId = (typeof TOOL_STOPS)[number]["id"];

/**
 * Ways to use the tools from other programs, as a group of their own in the navbar. Each sets up
 * something outside the site, so a new one (another uploader, a CLI) is one more entry here.
 */
export const INTEGRATIONS: Stop[] = [
  {
    id: "sharex",
    label: "ShareX",
    to: "/account/sharex",
    status: "open",
    blurb: "Send screenshots, files, text and links straight from ShareX."
  }
];

export const TOOLS_LINE: Line = {
  id: "tools",
  name: "Tools",
  stops: [...TOOL_STOPS]
};
