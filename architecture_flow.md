# PromptLock: Technical Architecture & Flow

## 1. High-Level Architecture

PromptLock is a decentralized application (dApp) that combines **Lit Protocol** for encryption/access control and **Arweave (via Irys)** for permanent storage.

```mermaid
graph TD
    User[User / Creator] -->|1. Enter Prompt| App[PromptLock App]
    
    subgraph "Encryption Layer (Lit Protocol)"
        App -->|2. Encrypt Request| LitNode[Lit Protocol Nodes]
        LitNode -->|3. Return Encrypted Data + Keys| App
    end
    
    subgraph "Storage Layer (Arweave/Irys)"
        App -->|4. Pay Storage Fee (ETH)| MetaMask[MetaMask Wallet]
        App -->|5. Upload Encrypted Data| Irys[Irys Network]
        Irys -->|6. Permanent Storage| Arweave[Arweave Blockchain]
        Irys -->|7. Return Transaction ID| App
    end
    
    App -->|8. Display Success| User
```

---

## 2. Detailed Data Flow: "Lock & Save" (Creator)

This flow demonstrates how a prompt is secured and stored.

```mermaid
sequenceDiagram
    participant Creator as 👤 Creator
    participant App as 💻 React App
    participant Lit as 🔥 Lit Protocol
    participant MM as 🦊 MetaMask
    participant Irys as ☁️ Irys/Arweave

    Creator->>App: Inputs "Secret Prompt"
    App->>Lit: Encrypt(Prompt, Condition="Must own Solana Wallet")
    Lit-->>App: Returns { Ciphertext, Hash }
    
    App->>MM: Request Payment (Sepolia ETH)
    MM->>App: Transaction Signed & Sent
    
    App->>Irys: Upload { Ciphertext, Hash, Condition }
    Irys-->>App: Returns Transaction ID (TX_ID)
    
    App->>Creator: Shows TX_ID & Success Message
```

---

## 3. Detailed Data Flow: "Decrypt" (Buyer/Viewer)

This flow demonstrates how a user retrieves and unlocks the content.

```mermaid
sequenceDiagram
    participant Viewer as 👤 Viewer
    participant App as 💻 React App
    participant Irys as ☁️ Irys/Arweave
    participant Phantom as 👻 Phantom Wallet
    participant Lit as 🔥 Lit Protocol

    Viewer->>App: Clicks "Decrypt" (providing TX_ID)
    App->>Irys: Fetch Data(TX_ID)
    Irys-->>App: Returns { Ciphertext, Hash, Condition }
    
    App->>Phantom: Request Wallet Signature (Auth)
    Phantom-->>App: Returns Signature (AuthSig)
    
    App->>Lit: Decrypt(Ciphertext, AuthSig)
    
    Note right of Lit: Lit Nodes verify:<br/>1. Signature is valid<br/>2. Wallet meets Condition (e.g. Balance > 0)
    
    Lit-->>App: Returns Decrypted "Secret Prompt"
    App->>Viewer: Displays Content
```

---

## 4. Technology Stack

| Component | Technology | Purpose |
|-----------|------------|---------|
| **Frontend** | React + Vite | User Interface |
| **Encryption** | Lit Protocol (v7) | Decentralized Access Control |
| **Storage** | Irys + Arweave | Permanent, censorship-resistant storage |
| **Payments** | Ethereum (Sepolia) | Paying for storage (Gas) |
| **Identity** | Solana (Phantom) | Access Control Condition (Who can decrypt) |

## 5. Security Model

*   **Client-Side Encryption**: The prompt is encrypted *in the browser* before it ever leaves the user's computer.
*   **Decentralized Keys**: No single server holds the decryption key. It is split among Lit Protocol nodes.
*   **On-Chain Conditions**: Access is granted based on verifiable blockchain state (e.g., wallet balance, NFT ownership), not a centralized database.
