// Quels gestes montrer pour installer l'app (js/install.js). Lancer : node tests/install.test.mjs
import assert from 'node:assert/strict';
import { way } from '../js/install.js';

const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
const droid = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const is = (ua, want, touch) => assert.equal(way({ ua, touch }), want, ua);
is(`${ios} Version/26.0 Mobile/15E148 Safari/604.1`, 'ios');
is(`${ios} CriOS/143.0.0.0 Mobile/15E148 Safari/604.1`, 'ios');
is(`${ios} Mobile/15E148 Instagram 400.0`, 'ios-app');
is(mac, 'ios', 5); // iPad
is(mac, 'mac', 0);
is(mac.replace('26.0', '16.6'), null, 0);
is(droid, 'android');
is(droid.replace('; K)', '; K; wv)'), 'android-app');
is('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', null);
is('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', null, 0);
console.log('install : tout est bon');
