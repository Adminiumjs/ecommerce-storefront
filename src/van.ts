/**
 * An order that goes with the shop's own van, read for a screen (the desk's and the customer's). What is known of the
 * delivery is what Deliveries last said of its stop; `stage` is the one figure to go by (`STAGE`, manifest/van.ts): a
 * stop taken back while the van is out keeps its state and says 0 here. Nothing heard is not "not delivered".
 */
export type VanRow = Record<string, unknown>;

/** The first Deliveries that says which of its rows hold a person, so that a removal in the shop reaches them. */
export const REMOVAL_REACHES_FROM = "1.0.59";

/** Whether a customer's removal in the shop reaches the stops of a Deliveries of this version; one that is not told is taken as new enough. */
export const removalReaches = (version: string | undefined): boolean => atLeast(version, REMOVAL_REACHES_FROM);

/** Whether an add-on's version is this one or later; one that is not told is taken as new enough. */
export function atLeast(version: string | undefined, from: string): boolean {
  if (version === undefined) return true;
  const [has, needs] = [version, from].map((v) => v.split("-")[0]!.split(".").map(Number)) as [number[], number[]];
  for (let i = 0; i < 3; i += 1) if ((has[i] ?? 0) !== needs[i]) return (has[i] ?? 0) > needs[i]!;
  return true;
}

export const STAGES = { stopped: 0, waiting: 1, onVan: 2, onWay: 3, delivered: 4, failed: 5 } as const;

const set = (value: unknown): boolean => value !== null && value !== undefined && value !== "";
export const isVan = (order: VanRow): boolean => order["by_van"] === true || order["by_van"] === 1;
/** How far its stop is, or null while nothing was heard. */
export const stageOf = (order: VanRow): number | null => (set(order["delivery_stage"]) ? Number(order["delivery_stage"]) : null);

export type VanState = "waits" | "planned" | "van" | "way" | "delivered" | "failed" | "stopped";

/**
 * Where the van is with an order, as its customer reads it; null for an order that needs no line (another service, not
 * paid, cancelled, handed over in person). A stop that was taken back because the order was unpacked is planned again.
 */
export function vanState(order: VanRow): VanState | null {
  const status = String(order["status"] ?? "");
  if (!isVan(order) || !["paid", "packed", "shipped"].includes(status)) return null;
  switch (stageOf(order)) {
    case STAGES.stopped:
      return status === "paid" ? "waits" : "stopped";
    case STAGES.onVan:
      return "van";
    case STAGES.onWay:
      return "way";
    case STAGES.delivered:
      return "delivered";
    case STAGES.failed:
      return "failed";
    default:
      return set(order["delivery_day"]) ? "planned" : "waits";
  }
}

/** How a delivery ended, by the figure the order keeps of it (`delivery_how`); null for a reason only the shop knows. */
export const HOW = { door: 1, neighbour: 2, left: 3, counter: 4, nobody: 5, part: 6 } as const;
export const howOf = (order: VanRow): number | null => (set(order["delivery_how"]) ? Number(order["delivery_how"]) : null);

/** "3/6" as Deliveries writes that only some of it was handed over; null for anything else. */
export function partOf(note: unknown): { some: string; all: string } | null {
  const found = /^(\d+)\/(\d+)$/.exec(String(note ?? ""));
  return found === null ? null : { some: found[1]!, all: found[2]! };
}
