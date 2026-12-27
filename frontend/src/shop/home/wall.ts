import hung from "./wall.json";

/** The size in pixels of a sock's hanging picture (scripts/render3d/dress.py --wall); only the socks the pages use are kept. */
export const wallSize = (name: string) => (hung as unknown as Record<string, [number, number]>)[name];
