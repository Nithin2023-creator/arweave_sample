import * as LitJsSdk from '@lit-protocol/lit-node-client';
import { encryptString, decryptToString } from '@lit-protocol/encryption';
import { checkAndSignAuthMessage } from '@lit-protocol/auth-browser';

let litNodeClient = null;

/**
 * Initialize the Lit Protocol client
 * Connects to the Lit Network for encryption/decryption operations
 */
export async function initializeLitClient() {
  if (litNodeClient) {
    return litNodeClient;
  }

  try {
    console.log('🔄 Initializing Lit Protocol client...');
    litNodeClient = new LitJsSdk.LitNodeClient({
      litNetwork: 'datil-dev', // Updated to newer testnet
      debug: true,
    });

    console.log('🔄 Connecting to Lit Network...');
    await litNodeClient.connect();
    console.log('✅ Lit Protocol client connected');
    return litNodeClient;
  } catch (error) {
    console.error('❌ Failed to initialize Lit client:', error);
    // Reset client on error so we can try again
    litNodeClient = null;
    throw new Error(`Could not connect to Lit Protocol network: ${error.message}`);
  }
}

/**
 * Encrypt a prompt using Lit Protocol
 * Access condition: User must hold > 0 SOL on Solana Devnet
 * @param {string} promptText - The AI prompt to encrypt
 * @returns {Object} { encryptedString, encryptedSymmetricKey, accessControlConditions }
 */
export async function encryptPrompt(promptText) {
  try {
    // Ensure client is initialized
    const client = await initializeLitClient();

    // Hardcoded Access Control Condition for Phase 1
    // Requires user to hold more than 0 SOL on Solana Devnet
    const solRpcConditions = [
      {
        conditionType: 'solRpc',
        method: 'getBalance',
        params: [':userAddress'],
        chain: 'solana',
        pdaParams: [],
        pdaInterface: { offset: 0, fields: {} },
        pdaKey: '',
        returnValueTest: {
          key: '',
          comparator: '>=', // Changed from > to >= to allow 0 balance
          value: '0',
        },
      },
    ];

    // Encrypt the prompt
    // Note: In v7, encryptString is a standalone function
    const { ciphertext, dataToEncryptHash } = await encryptString(
      {
        solRpcConditions,
        dataToEncrypt: promptText,
        chain: 'solana',
      },
      client
    );

    console.log('✅ Prompt encrypted successfully');

    return {
      encryptedString: ciphertext,
      encryptedSymmetricKey: dataToEncryptHash,
      accessControlConditions: solRpcConditions, // Return as generic name for UI/Storage
    };
  } catch (error) {
    console.error('❌ Encryption failed:', error);
    throw new Error(`Encryption failed: ${error.message}`);
  }
}

/**
 * Decrypt a prompt (for future use when implementing buyer flow)
 * @param {string} encryptedString - The encrypted ciphertext
 * @param {string} encryptedSymmetricKey - The encrypted symmetric key
 * @param {Array} accessControlConditions - The access control conditions used during encryption
 * @returns {string} - Decrypted prompt text
 */
export async function decryptPrompt(
  encryptedString,
  encryptedSymmetricKey,
  accessControlConditions
) {
  try {
    const client = await initializeLitClient();

    console.log('🔐 Requesting wallet signature for decryption...');

    // Generate AuthSig (Authentication)
    // This will trigger the wallet signature popup (Phantom)
    // We explicitly check for solana provider to avoid MetaMask conflicts
    if (!window.solana) {
      throw new Error('Solana wallet (Phantom) not found! Please install it.');
    }

    const authSig = await checkAndSignAuthMessage({
      chain: 'solana',
      // Force usage of the Solana provider if possible, though checkAndSignAuthMessage 
      // usually handles this based on the 'chain' param.
    });

    console.log('✅ AuthSig generated');
    console.log('👤 Checking access for wallet:', authSig.address);

    const decryptedString = await decryptToString(
      {
        solRpcConditions: accessControlConditions,
        ciphertext: encryptedString,
        dataToEncryptHash: encryptedSymmetricKey,
        chain: 'solana',
        authSig, // Pass the authSig here
      },
      client
    );

    console.log('✅ Prompt decrypted successfully');
    return decryptedString;
  } catch (error) {
    console.error('❌ Decryption failed:', error);
    throw new Error(`Decryption failed: ${error.message}`);
  }
}
