// Imported before the helpers: points them at the distribution that adds the outside plugin.
const { API_URL, CHECKINS_API_URL, CHECKINS_DB_HOST } = process.env;
if (!CHECKINS_API_URL || !CHECKINS_DB_HOST) {
  throw new Error("CHECKINS_API_URL and CHECKINS_DB_HOST are not set (see compose.yaml)");
}

export const defaultApi = API_URL ?? "http://localhost:3000";
process.env.API_URL = CHECKINS_API_URL;
process.env.DB_HOST = CHECKINS_DB_HOST;
