// Every photo of a listing, cover first.
// Older listings (or API rows without image_urls)
// only have the single image_url.
export function getListingPhotos(property) {
  const list = Array.isArray(property?.image_urls)
    ? property.image_urls.filter(Boolean)
    : [];

  if (list.length > 0) return list;

  return property?.image_url ? [property.image_url] : [];
}

// Match the backend limits. Hosts need at
// least MIN_PHOTOS photos to list a property.
export const MIN_PHOTOS = 4;
export const MAX_PHOTOS = 10;

// Same rule as the backend: http(s) URLs only.
export function isPhotoUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
