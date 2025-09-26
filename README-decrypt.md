# Polkadot.js Key Decryption Tool

A TypeScript utility to decrypt Polkadot.js exported key files (JSON format).

## Features

- Decrypts standard Polkadot.js key exports (`.json` files)
- Supports sr25519 keys with PKCS8 encoding
- Handles scrypt + xsalsa20-poly1305 encryption
- Interactive password prompt or command-line password
- Built using official Polkadot.js libraries for maximum compatibility

## Usage

### Command Line

```sh
# Interactive password prompt
bun src/decrypt-polkadot-key.ts path/to/keyfile.json

# Password as argument (not recommended for production)
bun src/decrypt-polkadot-key.ts path/to/keyfile.json yourpassword
```

### Example

```sh
bun src/decrypt-polkadot-key.ts 5Dr24SR8LCRsG3pGb4VjUE11yEjuvWhoHk4cLBmN85znWzp6.json
```

### Interactive Example

```sh
bun src/example-decrypt.ts
```

## Output

When successful, the script outputs:
- ✅ Decryption status
- Account address
- Public key (hex)
- Private key availability (for security, not displayed by default)

## Key File Format

The script expects Polkadot.js JSON export format:

```json
{
  "encoded": "hex_encoded_encrypted_data",
  "encoding": {
    "content": ["pkcs8", "sr25519"],
    "type": ["scrypt", "xsalsa20-poly1305"],
    "version": "3"
  },
  "address": "5Dr24SR8LCRsG3pGb4VjUE11yEjuvWhoHk4cLBmN85znWzp6",
  "meta": {
    "genesisHash": "",
    "name": "account-name",
    "whenCreated": 1739025342750
  }
}
```

## Dependencies

- `@polkadot/util-crypto` - Cryptographic utilities
- `@polkadot/keyring` - Key management
- `@polkadot/util` - General utilities
- `prompt-sync` - Interactive password input

## Security Notes

- Private keys are sensitive data - handle with care
- Use interactive password input in production
- Consider the security of your terminal/environment
- The decrypted key exists in memory during execution