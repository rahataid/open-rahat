import { resolve } from "node:path";

/** Beside `dist/`, so it is in the deployed bundle. */
export const manifestPath = resolve(__dirname, "../plugins.json");
