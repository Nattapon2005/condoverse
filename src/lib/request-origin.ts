const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** Treat local development aliases as equivalent only on the same local server. */
export function isAllowedRequestOrigin(origin: string, requestUrl: string, configuredUrl?: string) {
  try {
    const supplied = new URL(origin);
    const expected = new URL(configuredUrl || requestUrl);
    const request = new URL(requestUrl);
    // Origin headers contain only an origin, never a path, credentials, or query.
    if (origin !== supplied.origin) return false;
    if (supplied.origin === expected.origin) return true;
    return [supplied, expected, request].every(url =>
      loopbackHosts.has(url.hostname) &&
      url.protocol === expected.protocol &&
      url.port === expected.port
    );
  } catch {
    return false;
  }
}
