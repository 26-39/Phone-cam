const { Bonjour } = require('bonjour-service');

/**
 * Resolves the first `_phonecam._tcp` service seen on the LAN. Phase 1 assumes exactly one
 * paired phone; Phase 3 keeps a list (the "trusted paired phones" settings list) and matches by
 * stored phoneId instead of "whichever answers first".
 */
function discoverPhone({ timeoutMs = 8000 } = {}) {
  return new Promise((resolve, reject) => {
    const bonjour = new Bonjour();
    const browser = bonjour.find({ type: 'phonecam' });

    const timer = setTimeout(() => {
      browser.stop();
      bonjour.destroy();
      reject(new Error('No phone found on the local network within timeout'));
    }, timeoutMs);

    browser.on('up', (service) => {
      clearTimeout(timer);
      browser.stop();
      const host = service.referer?.address || service.addresses?.[0];
      resolve({ host, port: service.port, name: service.name });
      bonjour.destroy();
    });
  });
}

module.exports = { discoverPhone };
