#!/usr/bin/env bun
import { readFileSync } from 'fs';
import { cryptoWaitReady, keyFromPath, cryptoScryptDecode } from '@polkadot/util-crypto';
import { u8aToHex, hexToU8a, u8aConcat, stringToU8a } from '@polkadot/util';
import { Keyring } from '@polkadot/keyring';

interface PolkadotExport {
  encoded: string;
  encoding: {
    content: string[];
    type: string[];
    version: string;
  };
  address: string;
  meta: {
    genesisHash: string;
    name: string;
    whenCreated: number;
  };
}

function promptPassword(): string {
  const prompt = require('prompt-sync')({ sigint: true });
  return prompt('Enter password: ', { echo: '*' });
}

async function decryptPolkadotKey(jsonPath: string, password?: string): Promise<void> {
  try {
    await cryptoWaitReady();

    const fileContent = readFileSync(jsonPath, 'utf-8');
    const keyData: PolkadotExport = JSON.parse(fileContent);

    console.log(`Decrypting key for address: ${keyData.address}`);
    console.log(`Key name: ${keyData.meta.name}`);
    console.log(`Encryption: ${keyData.encoding.type.join(' + ')}`);
    console.log(`Content type: ${keyData.encoding.content.join(' + ')}`);

    if (!password) {
      password = promptPassword();
    }

    if (!password) {
      throw new Error('Password is required');
    }

    console.log('Using Polkadot.js native decryption...');

    const keyring = new Keyring({ type: 'sr25519' });

    try {
      const keyPair = keyring.addFromJson(keyData);
      keyPair.decodePkcs8(password);

      console.log('\n✅ Successfully decrypted!');
      console.log(`Address: ${keyPair.address}`);
      console.log(`Public Key: ${u8aToHex(keyPair.publicKey)}`);

      // Access the private key from the seed or secretKey
      const privateKey = keyPair.secretKey || keyPair.seed;
      if (privateKey) {
        console.log(`Private Key: ${u8aToHex(privateKey)}`);
        console.log(`Private Key Length: ${privateKey.length} bytes`);
      } else {
        // Try to get it via the keyring pair methods
        const seed = keyPair.seed;
        if (seed) {
          console.log(`Seed: ${u8aToHex(seed)}`);
          console.log(`Seed Length: ${seed.length} bytes`);
        } else {
          console.log('Private key: Successfully decrypted but not accessible via standard methods');
          console.log('Available properties:', Object.keys(keyPair));
        }
      }

      return keyPair;
    } catch (decryptError) {
      console.log(`\nDecryption error details: ${decryptError}`);
      throw new Error('Decryption failed - incorrect password or corrupted key file');
    }

  } catch (error) {
    console.error('❌ Decryption failed:', error);
    process.exit(1);
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.log('Usage: bun decrypt-polkadot-key.ts <json-file-path> [password]');
    console.log('Example: bun decrypt-polkadot-key.ts ./5Dr24SR8LCRsG3pGb4VjUE11yEjuvWhoHk4cLBmN85znWzp6.json');
    process.exit(1);
  }

  const jsonPath = args[0];
  const password = args[1];

  decryptPolkadotKey(jsonPath, password);
}

export { decryptPolkadotKey };