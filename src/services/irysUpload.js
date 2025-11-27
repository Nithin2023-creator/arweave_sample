import { WebIrys } from '@irys/sdk';
import { ethers } from 'ethers';

/**
 * Initialize Irys client for uploading to Arweave on Devnet
 * Uses browser-based wallet for signing transactions
 * @returns {WebIrys} Configured Irys client
 */
export async function initializeIrys() {
    try {
        // Check if MetaMask or other Web3 wallet is available
        if (!window.ethereum) {
            throw new Error(
                'No Web3 wallet detected. Please install MetaMask or another Ethereum wallet.'
            );
        }

        // Request account access
        await window.ethereum.request({ method: 'eth_requestAccounts' });

        // Handle multiple wallets (e.g. MetaMask + Phantom both injected)
        let provider;
        if (window.ethereum.providers) {
            // Find MetaMask specifically
            const metaMaskProvider = window.ethereum.providers.find(p => p.isMetaMask);
            if (metaMaskProvider) {
                provider = new ethers.providers.Web3Provider(metaMaskProvider);
                console.log('✅ Using MetaMask provider');
            } else {
                provider = new ethers.providers.Web3Provider(window.ethereum);
            }
        } else {
            provider = new ethers.providers.Web3Provider(window.ethereum);
        }

        // Force switch to Sepolia network (Chain ID: 11155111 / 0xaa36a7)
        const SEPOLIA_CHAIN_ID = '0xaa36a7';
        const network = await provider.getNetwork();

        if (network.chainId !== 11155111) {
            console.log(`⚠️ Wrong network detected (Chain ID: ${network.chainId}). Switching to Sepolia...`);
            try {
                await window.ethereum.request({
                    method: 'wallet_switchEthereumChain',
                    params: [{ chainId: SEPOLIA_CHAIN_ID }],
                });
            } catch (switchError) {
                // This error code indicates that the chain has not been added to MetaMask.
                if (switchError.code === 4902) {
                    throw new Error('Please add Sepolia Testnet to your MetaMask.');
                }
                throw switchError;
            }
        }

        // Check and log ETH balance to debug "have 0" error
        const signer = provider.getSigner();
        const address = await signer.getAddress();
        const balance = await provider.getBalance(address);
        console.log(`👤 User Address: ${address}`);
        console.log(`💰 User ETH Balance: ${ethers.utils.formatEther(balance)} ETH`);

        if (balance.eq(0)) {
            console.warn('⚠️ User has 0 ETH. Transactions will fail.');
        }

        // Initialize WebIrys with devnet configuration
        // WebIrys is specifically designed for browser usage with injected providers
        const irys = new WebIrys({
            url: 'https://devnet.irys.xyz', // Devnet URL
            token: 'ethereum', // Using Ethereum for payment
            wallet: { provider: provider }, // Pass the provider directly
        });

        console.log('🔄 Connecting to Irys...');
        await irys.ready(); // Wait for connection to be ready
        console.log('✅ Irys client initialized');
        console.log('📍 Irys address:', irys.address);

        return irys;
    } catch (error) {
        console.error('❌ Failed to initialize Irys:', error);
        throw new Error(`Irys initialization failed: ${error.message}`);
    }
}

/**
 * Check Irys balance
 * @param {WebIrys} irys - Irys client instance
 * @returns {string} Balance in atomic units
 */
export async function checkIrysBalance(irys) {
    try {
        const balance = await irys.getLoadedBalance();
        console.log(`💰 Irys balance: ${irys.utils.fromAtomic(balance)} ETH`);
        return balance;
    } catch (error) {
        console.error('❌ Failed to check balance:', error);
        throw error;
    }
}

/**
 * Fund Irys account (if needed)
 * @param {WebIrys} irys - Irys client instance
 * @param {string} amount - Amount in ETH to fund
 */
export async function fundIrys(irys, amount) {
    try {
        const fundTx = await irys.fund(irys.utils.toAtomic(amount));
        console.log(`✅ Funded Irys with ${amount} ETH. TX: ${fundTx.id}`);
        return fundTx;
    } catch (error) {
        console.error('❌ Failed to fund Irys:', error);
        throw error;
    }
}

/**
 * Upload encrypted prompt data to Arweave via Irys
 * @param {Object} encryptedData - Object containing encrypted prompt and metadata
 * @param {string} encryptedData.encryptedString - The encrypted ciphertext
 * @param {string} encryptedData.encryptedSymmetricKey - The encrypted symmetric key
 * @param {Array} encryptedData.accessControlConditions - Access control conditions
 * @param {Object} metadata - Additional metadata (optional)
 * @returns {string} Arweave transaction ID
 */
export async function uploadToArweave(encryptedData, metadata = {}) {
    try {
        const irys = await initializeIrys();

        // Prepare data package
        const dataPackage = {
            encrypted: {
                ciphertext: encryptedData.encryptedString,
                dataToEncryptHash: encryptedData.encryptedSymmetricKey,
                accessControlConditions: encryptedData.accessControlConditions,
            },
            metadata: {
                uploadedAt: new Date().toISOString(),
                contentType: 'ai-prompt',
                version: '1.0',
                ...metadata,
            },
        };

        // Convert to JSON string
        const dataString = JSON.stringify(dataPackage);

        // Check balance before upload
        const balance = await checkIrysBalance(irys);

        // Get upload price
        const price = await irys.getPrice(dataString.length);
        console.log(
            `📊 Upload cost: ${irys.utils.fromAtomic(price)} ETH for ${dataString.length} bytes`
        );

        // Check if we have enough balance
        if (balance.lt(price)) {
            console.log(`⚠️ Balance (${balance}) is less than price (${price})`);
            const needed = price.minus(balance);
            console.log(`Funding Irys with ${irys.utils.fromAtomic(needed)} ETH...`);

            try {
                await irys.fund(needed);
                console.log('✅ Successfully funded Irys node');
            } catch (fundError) {
                throw new Error(`Failed to fund Irys node: ${fundError.message}`);
            }
        }

        // Upload to Arweave
        console.log('📤 Uploading to Arweave via Irys...');
        const receipt = await irys.upload(dataString, {
            tags: [
                { name: 'Content-Type', value: 'application/json' },
                { name: 'App-Name', value: 'PromptLock' },
                { name: 'App-Version', value: '1.0' },
                { name: 'Data-Type', value: 'encrypted-prompt' },
            ],
        });

        console.log('✅ Upload successful!');
        console.log(`📍 Transaction ID: ${receipt.id}`);
        console.log(`🔗 View on Arweave: https://gateway.irys.xyz/${receipt.id}`);

        return receipt.id;
    } catch (error) {
        console.error('❌ Upload failed:', error);
        throw new Error(`Arweave upload failed: ${error.message}`);
    }
}

/**
 * Retrieve encrypted data from Arweave
 * @param {string} transactionId - Arweave transaction ID
 * @returns {Object} Encrypted data package
 */
export async function retrieveFromArweave(transactionId) {
    try {
        const url = `https://gateway.irys.xyz/${transactionId}`;
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`Failed to fetch data: ${response.statusText}`);
        }

        const data = await response.json();
        console.log('✅ Retrieved encrypted data from Arweave');
        return data;
    } catch (error) {
        console.error('❌ Failed to retrieve data:', error);
        throw new Error(`Retrieval failed: ${error.message}`);
    }
}
