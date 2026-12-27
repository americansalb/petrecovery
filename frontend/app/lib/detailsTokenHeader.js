/**
 * The name of the header that carries the details token.
 *
 * It lives in a file that imports nothing. The token itself is made and
 * checked in app/lib/detailsToken.js with Node's crypto, and a client
 * component that imported this one string from there took a 125 kB crypto
 * stand-in into the browser on the pet page and the report form.
 */
export const DETAILS_TOKEN_HEADER = 'x-details-token';
