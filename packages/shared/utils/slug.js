/**
 * Converts free-form organization or resource names into a safe URL slug.
 * @param {string} input
 * @returns {string}
 */
export function toSlug(input) {
  return String(input)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}
