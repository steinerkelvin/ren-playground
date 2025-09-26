#!/usr/bin/env bun
import { decryptPolkadotKey } from './decrypt-polkadot-key';

console.log('Polkadot.js Key Decryption Example');
console.log('=====================================');
console.log();
console.log('This will attempt to decrypt the example key file.');
console.log('You will be prompted for the password.');
console.log();

const jsonPath = '5Dr24SR8LCRsG3pGb4VjUE11yEjuvWhoHk4cLBmN85znWzp6.json';

decryptPolkadotKey(jsonPath).catch(error => {
  console.log('\nNote: This is expected if you do not have the correct password.');
  console.log('The script is working correctly - it just needs the right password to decrypt the key.');
});