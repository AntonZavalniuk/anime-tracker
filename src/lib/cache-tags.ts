/**
 * Cache tags of per-user data. Reads are cached with `cacheTag(...)` and the
 * server actions that change the data expire the same tag with `updateTag`.
 */
export const animeTag = (userId: string) => `anime:${userId}`;
export const tableSettingsTag = (userId: string) => `table-settings:${userId}`;
export const userTag = (userId: string) => `user:${userId}`;
