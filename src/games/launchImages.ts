import globe from './hackconnect/assets/security-globe.webp'
import hackConnect from './hackconnect/assets/wordmark.webp'
import bruteForce from './bruteforce/assets/wordmark.webp'
import dataCrack from './datacrack/assets/wordmark-sightseer.webp'

// Games without an intro need these images before their first playable frame.
export const launchImages: Partial<Record<string, readonly string[]>> = {
  hackconnect: [globe, hackConnect],
  bruteforce: [bruteForce],
  datacrack: [dataCrack],
}
