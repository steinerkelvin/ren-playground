import * as TorusSDK from "@torus-network/sdk";
import { Keyring } from "@polkadot/keyring";
import { u8aToHex } from "@polkadot/util";
import { cryptoWaitReady } from "@polkadot/util-crypto";

interface SessionToken {
  token: string;
  expiresAt: Date;
}

export class SwarmAuth {
  private sessionToken: SessionToken | null = null;
  private readonly apiBaseUrl: string;
  private keyring: Keyring;
  private keypair: any;
  private initialized = false;

  constructor(apiBaseUrl: string = "https://memory.sension.torus.directory") {
    this.apiBaseUrl = apiBaseUrl;
    this.keyring = new Keyring({ type: "sr25519" });
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    // Wait for WASM crypto to be ready
    await cryptoWaitReady();

    // Load mnemonic from environment
    const mnemonic = process.env.AGENT_MNEMONIC;
    if (!mnemonic) {
      throw new Error(
        "AGENT_MNEMONIC environment variable is required for authentication"
      );
    }

    try {
      this.keypair = this.keyring.addFromUri(mnemonic);
      this.initialized = true;
    } catch (error) {
      throw new Error(`Invalid mnemonic phrase: ${error}`);
    }
  }

  async authenticate(): Promise<string> {
    await this.initialize();

    if (this.sessionToken && this.sessionToken.expiresAt > new Date()) {
      return this.sessionToken.token;
    }

    try {
      const challengeData = await this.createChallenge();
      const signedChallenge = await this.signChallenge(
        challengeData.message,
        challengeData.challengeToken
      );
      const token = await this.verifySignature(signedChallenge);

      this.sessionToken = {
        token,
        expiresAt: new Date(Date.now() + 3600000), // 1 hour from now
      };

      return token;
    } catch (error) {
      throw new Error(`Authentication failed: ${error}`);
    }
  }

  private async createChallenge(): Promise<{
    challengeToken: string;
    message: string;
  }> {
    const walletAddress = this.keypair.address;

    const response = await fetch(`${this.apiBaseUrl}/api/auth/challenge`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        wallet_address: walletAddress,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to create challenge: ${response.statusText}`);
    }

    const data = (await response.json()) as {
      challenge_token: string;
      message: string;
    };
    return {
      challengeToken: data.challenge_token,
      message: data.message,
    };
  }

  private async signChallenge(
    message: string,
    challengeToken: string
  ): Promise<{ challenge_token: string; signature: string }> {
    try {
      // Sign the message (not the token) with the keypair
      const signature = this.keypair.sign(message);
      const signatureHex = u8aToHex(signature).slice(2); // Remove '0x' prefix

      return {
        challenge_token: challengeToken,
        signature: signatureHex,
      };
    } catch (error) {
      throw new Error(`Failed to sign challenge: ${error}`);
    }
  }

  private async verifySignature(signedChallenge: {
    challenge_token: string;
    signature: string;
  }): Promise<string> {
    const response = await fetch(`${this.apiBaseUrl}/api/auth/verify`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(signedChallenge),
    });

    if (!response.ok) {
      throw new Error(`Failed to verify signature: ${response.statusText}`);
    }

    const data = (await response.json()) as { session_token: string };
    return data.session_token;
  }

  isAuthenticated(): boolean {
    return (
      this.sessionToken !== null && this.sessionToken.expiresAt > new Date()
    );
  }

  getToken(): string | null {
    return this.sessionToken?.token || null;
  }

  clearToken(): void {
    this.sessionToken = null;
  }

  async getWalletAddress(): Promise<string> {
    await this.initialize();
    return this.keypair.address;
  }

  // For debugging - get public key in hex format
  async getPublicKeyHex(): Promise<string> {
    await this.initialize();
    return u8aToHex(this.keypair.publicKey);
  }
}
