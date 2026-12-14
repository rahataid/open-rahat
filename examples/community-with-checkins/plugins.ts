// The plugin list of a Community build that adds the outside plugin. It takes the place of
// apps/community/src/plugins.ts (see the `build-checkins` stage in the Dockerfile).
import checkins from "@example/plugin-checkins";
import notes from "@openrahat/plugin-notes";

export const plugins = [notes, checkins];
