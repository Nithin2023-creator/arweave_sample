import { useState } from 'react';
import { encryptPrompt, decryptPrompt } from '../services/litProtocol';
import { uploadToArweave, retrieveFromArweave } from '../services/irysUpload';

export default function PromptLocker() {
    const [promptText, setPromptText] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [transactionId, setTransactionId] = useState('');
    const [error, setError] = useState('');
    const [currentStep, setCurrentStep] = useState('');
    const [decryptedText, setDecryptedText] = useState('');
    const [isDecrypting, setIsDecrypting] = useState(false);

    const handleDecrypt = async () => {
        if (!transactionId) return;

        setIsDecrypting(true);
        setError('');

        try {
            console.log('🔄 Fetching from Arweave...');
            const data = await retrieveFromArweave(transactionId);

            console.log('🔓 Decrypting...');
            const text = await decryptPrompt(
                data.encrypted.ciphertext,
                data.encrypted.dataToEncryptHash,
                data.encrypted.accessControlConditions
            );

            setDecryptedText(text);
        } catch (err) {
            console.error('❌ Decryption error:', err);
            setError('Decryption failed: ' + err.message);
        } finally {
            setIsDecrypting(false);
        }
    };

    const handleLockAndSave = async () => {
        // Validation
        if (!promptText.trim()) {
            setError('Please enter a prompt to encrypt');
            return;
        }

        setIsLoading(true);
        setError('');
        setTransactionId('');

        try {
            // Step 1: Encrypt the prompt
            setCurrentStep('Encrypting prompt with Lit Protocol...');
            console.log('🔐 Starting encryption...');
            const encryptedData = await encryptPrompt(promptText);
            console.log('✅ Encryption complete');

            // Step 2: Upload to Arweave
            setCurrentStep('Uploading to Arweave via Irys...');
            console.log('📤 Starting upload...');
            const txId = await uploadToArweave(encryptedData, {
                promptLength: promptText.length,
                encryptedAt: new Date().toISOString(),
            });
            console.log('✅ Upload complete');

            // Success!
            setTransactionId(txId);
            setCurrentStep('');

            // Clear the form
            setPromptText('');
        } catch (err) {
            console.error('❌ Error:', err);
            setError(err.message || 'An unexpected error occurred');
            setCurrentStep('');
        } finally {
            setIsLoading(false);
        }
    };

    const handleCopyTxId = () => {
        navigator.clipboard.writeText(transactionId);
        alert('Transaction ID copied to clipboard!');
    };

    const handleNewPrompt = () => {
        setTransactionId('');
        setError('');
        setPromptText('');
        setDecryptedText('');
    };

    return (
        <div className="card">
            <h2 className="text-center mb-lg" style={{ fontSize: '1.5rem', fontWeight: '700' }}>
                🔒 Lock Your AI Prompt
            </h2>

            <div className="form-group">
                <label htmlFor="prompt-input" className="form-label">
                    Enter Your AI Prompt
                </label>
                <textarea
                    id="prompt-input"
                    className="form-textarea"
                    placeholder="Example: You are a helpful AI assistant specialized in Web3 development. You provide clear, concise answers and code examples..."
                    value={promptText}
                    onChange={(e) => setPromptText(e.target.value)}
                    disabled={isLoading}
                />
            </div>

            <button
                className="btn btn-primary btn-full"
                onClick={handleLockAndSave}
                disabled={isLoading}
            >
                {isLoading ? (
                    <>
                        <span className="spinner"></span>
                        {currentStep || 'Processing...'}
                    </>
                ) : (
                    <>
                        <span>🔐</span>
                        Lock & Save to Arweave
                    </>
                )}
            </button>

            {error && (
                <div className="error-message">
                    <strong>Error:</strong> {error}
                </div>
            )}

            {transactionId && (
                <div className="result-container">
                    <div className="result-title">
                        <span>✅</span>
                        Successfully Saved to Arweave!
                    </div>

                    <div style={{ marginBottom: 'var(--spacing-md)' }}>
                        <div className="form-label" style={{ marginBottom: 'var(--spacing-xs)' }}>
                            Transaction ID:
                        </div>
                        <div className="result-content">{transactionId}</div>
                    </div>

                    <div className="result-actions">
                        <button className="btn-secondary" onClick={handleCopyTxId}>
                            📋 Copy TX ID
                        </button>
                        <a
                            href={`https://gateway.irys.xyz/${transactionId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-secondary"
                        >
                            🔗 View on Arweave
                        </a>
                        <button
                            className="btn-secondary"
                            onClick={handleDecrypt}
                            disabled={isDecrypting}
                        >
                            {isDecrypting ? '🔓 Decrypting...' : '🔓 Decrypt Prompt'}
                        </button>
                        <button className="btn-secondary" onClick={handleNewPrompt}>
                            ➕ Lock Another Prompt
                        </button>
                    </div>

                    {decryptedText && (
                        <div style={{ marginTop: 'var(--spacing-md)', padding: 'var(--spacing-md)', background: 'rgba(0, 255, 136, 0.1)', borderRadius: 'var(--radius-md)', border: '1px solid var(--accent-green)' }}>
                            <div className="result-title" style={{ fontSize: '1rem', marginBottom: 'var(--spacing-xs)' }}>
                                🔓 Decrypted Content:
                            </div>
                            <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                                {decryptedText}
                            </div>
                        </div>
                    )}
                </div>
            )}

            <div className="info-box">
                <strong>ℹ️ Phase 1 - Creator Flow</strong>
                <br />
                This demo encrypts your prompt using <strong>Lit Protocol</strong> with a hardcoded access
                control condition (user must hold &gt; 0 SOL on Solana Devnet) and stores it permanently on{' '}
                <strong>Arweave</strong> via Irys.
                <br />
                <br />
                <strong>Note:</strong> You'll need a Web3 wallet (MetaMask) with some Sepolia ETH to fund
                the Irys upload (for gas fees).
                <br />
                <a
                    href="https://cloud.google.com/application/web3/faucet/ethereum/sepolia"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--accent-blue)', textDecoration: 'none', fontWeight: 'bold' }}
                >
                    🚰 Get Free Sepolia ETH (Google Cloud)
                </a>
            </div>
        </div>
    );
}
