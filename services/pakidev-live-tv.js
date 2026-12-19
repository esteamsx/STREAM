import { pakidevRequest } from "./pakidev-api.js";

const CACHE_TTL_MS = 10 * 60 * 1000;
const CHANNEL_CACHE_MAX = 500;
const channelCache = new Map();
const groupCache = new Map();

function cleanText(value, max = 200) {
  return String(value ?? "").trim().slice(0, max);
}

function safeHttpsUrl(value) {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

function providerChannels(data) {
  return Array.isArray(data?.channels) ? data.channels : [];
}

function normalizeStream(record) {
  if (!record || typeof record !== "object") return null;
  const url = safeHttpsUrl(record.url || record.stream_url || record.streamUrl || record.m3u8);
  return url ? { url } : null;
}

export function normalizePakidevChannel(record, defaultGroup = "General") {
  if (!record || typeof record !== "object") return null;
  const id = cleanText(record.id || record.channel_id || record.channelId, 128);
  const name = cleanText(record.name || record.title || record.channel_name, 200);
  if (!id || !name) return null;

  const streams = (Array.isArray(record.streams) ? record.streams : [])
    .map(normalizeStream)
    .filter(Boolean);
  if (!streams.length) return null;

  const logo = safeHttpsUrl(record.logo || record.logo_url || record.logoUrl || record.thumbnail);
  const country = cleanText(record.country || record.country_code, 32);
  const group = cleanText(record.category || record.group || record.genre || defaultGroup, 100) || "General";
  return { id, name, group, country, logo, streams };
}

function cacheChannels(channels) {
  for (const channel of channels) {
    if (channelCache.size >= CHANNEL_CACHE_MAX && !channelCache.has(channel.id)) {
      channelCache.delete(channelCache.keys().next().value);
    }
    channelCache.set(channel.id, { channel, expires: Date.now() + CACHE_TTL_MS });
  }
}

function readCachedChannel(id) {
  const hit = channelCache.get(String(id || ""));
  if (!hit) return null;
  if (hit.expires < Date.now()) {
    channelCache.delete(String(id || ""));
    return null;
  }
  return hit.channel;
}

async function fetchChannels(params = {}) {
  const data = await pakidevRequest("iptv", {
    mode: "channels",
    limit: Math.min(500, Math.max(1, Number(params.limit) || 500)),
    ...(params.category ? { category: params.category } : {}),
    ...(params.country ? { country: params.country } : {}),
    ...(params.language ? { language: params.language } : {}),
    ...(params.q ? { q: params.q } : {}),
  }, { cacheMs: CACHE_TTL_MS, timeoutMs: 45000 });
  const unique = new Map();
  for (const record of providerChannels(data)) {
    const channel = normalizePakidevChannel(record, params.category || "General");
    if (channel && !unique.has(channel.id)) unique.set(channel.id, channel);
  }
  const channels = [...unique.values()];
  cacheChannels(channels);
  return channels;
}

export function groupPakidevChannels(channels) {
  const groups = new Map();
  for (const channel of channels || []) {
    let entry = groups.get(channel.group);
    if (!entry) {
      entry = { category: channel.group, count: 0, channels: [] };
      groups.set(channel.group, entry);
    }
    entry.count++;
    entry.channels.push(channel);
  }
  return [...groups.values()];
}

export async function getPakidevChannelGroups() {
  const hit = groupCache.get("all");
  if (hit && hit.expires > Date.now()) return hit.value;
  const data = await pakidevRequest("iptv", { mode: "categories" }, { cacheMs: CACHE_TTL_MS, timeoutMs: 30000 });
  const categories = Array.isArray(data?.categories) ? data.categories : [];
  const value = categories
    .map((item) => ({ category: cleanText(item.name || item.category || item.label, 100), count: Number(item.count || item.channels || 0) }))
    .filter((item) => item.category);
  if (!value.length) throw new Error("PakiDev returned no IPTV categories.");
  groupCache.set("all", { value, expires: Date.now() + CACHE_TTL_MS });
  return value;
}

export async function getPakidevChannelsForGroup(groupName) {
  const wanted = cleanText(groupName, 100);
  if (!wanted) return [];
  const channels = await fetchChannels({ category: wanted });
  return channels.map(({ id, name, group, country, logo }) => ({ id, name, category: group, country, logo }));
}

export async function getPakidevChannels() {
  return fetchChannels({});
}

export async function getPakidevChannelById(channelId) {
  const wanted = String(channelId || "");
  const cached = readCachedChannel(wanted);
  if (cached) return cached;

  const channels = await fetchChannels({ q: wanted, limit: 100 });
  return channels.find((channel) => channel.id === wanted) || null;
}

export async function searchPakidevChannels(query, limit = 20) {
  const wanted = cleanText(query, 120);
  if (!wanted) return [];
  const max = Math.max(1, Math.min(40, Number(limit) || 20));
  const channels = await fetchChannels({ q: wanted, limit: max });
  return channels.slice(0, max).map(({ id, name, group, country, logo }) => ({ id, name, category: group, country, logo }));
}

export async function getPakidevStreamUrls(channelId) {
  const channel = await getPakidevChannelById(channelId);
  return channel ? channel.streams.map((stream) => stream.url) : [];
}

export async function getPakidevStreamUrl(channelId) {
  const urls = await getPakidevStreamUrls(channelId);
  if (!urls.length) throw new Error("PakiDev returned no playable stream for this channel.");
  return urls[0];
}

export function __resetPakidevLiveTvStateForTests() {
  channelCache.clear();
  groupCache.clear();
}
