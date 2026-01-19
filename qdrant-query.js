#!/usr/bin/env node
/**
 * Qdrant Query CLI
 * 
 * Interactive CLI tool to query the Qdrant vault collection.
 * Takes user input, generates embeddings, and searches the collection.
 */

// Load environment variables from .env file
require('dotenv').config();

const { QdrantClient } = require('@qdrant/js-client-rest');
const readline = require('readline');

/**
 * Create and return a Qdrant client instance.
 */
function getQdrantClient() {
    const url = process.env.QDRANT_URL || 'http://localhost:6333';
    
    const client = new QdrantClient({
        url: url,
        timeout: 30000,
    });
    
    return client;
}

/**
 * Generate embedding using Ollama.
 * 
 * @param {string} text - Text to embed
 * @param {string} model - Ollama model name (default: mxbai-embed-large)
 * @param {string} ollamaUrl - Ollama API URL
 * @returns {Promise<Array<number>>} Embedding vector
 */
async function generateEmbeddingOllama(text, model = 'mxbai-embed-large', ollamaUrl = 'http://localhost:11434') {
    try {
        const response = await fetch(`${ollamaUrl}/api/embeddings`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: model,
                prompt: text,
            }),
        });

        if (!response.ok) {
            throw new Error(`Ollama API error: ${response.statusText}`);
        }

        const data = await response.json();
        return data.embedding;
    } catch (error) {
        throw new Error(`Failed to generate embedding with Ollama: ${error.message}`);
    }
}

/**
 * Generate embedding using OpenRouter.
 * 
 * @param {string} text - Text to embed
 * @param {string} model - OpenRouter model name
 * @param {string} apiKey - OpenRouter API key
 * @returns {Promise<Array<number>>} Embedding vector
 */
async function generateEmbeddingOpenRouter(text, model, apiKey) {
    try {
        const response = await fetch('https://openrouter.ai/api/v1/embeddings', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                model: model,
                input: text,
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`OpenRouter API error: ${response.status} ${errorText}`);
        }

        const data = await response.json();
        return data.data[0].embedding;
    } catch (error) {
        throw new Error(`Failed to generate embedding with OpenRouter: ${error.message}`);
    }
}

/**
 * Search Qdrant collection with a query vector.
 * 
 * @param {QdrantClient} client - Qdrant client
 * @param {string} collectionName - Collection name
 * @param {Array<number>} queryVector - Query embedding vector
 * @param {number} limit - Number of results to return
 * @param {Object} filter - Optional filter
 * @returns {Promise<Array>} Search results
 */
async function searchQdrant(client, collectionName, queryVector, limit = 10, filter = null) {
    try {
        const searchParams = {
            vector: {
                name: 'dense-vector',
                vector: queryVector,
            },
            limit: limit,
            with_payload: true,
            with_vector: false,
        };

        if (filter) {
            searchParams.filter = filter;
        }

        const results = await client.search(collectionName, searchParams);
        return results;
    } catch (error) {
        throw new Error(`Qdrant search error: ${error.message}`);
    }
}

/**
 * Display search results in a readable format.
 * 
 * @param {Array} results - Search results from Qdrant
 */
function displayResults(results) {
    if (results.length === 0) {
        console.log('\nNo results found.\n');
        return;
    }

    console.log(`\nFound ${results.length} results:\n`);
    console.log('='.repeat(80));

    for (let i = 0; i < results.length; i++) {
        const result = results[i];
        const payload = result.payload || {};
        const score = result.score || 0;

        console.log(`\n[${i + 1}] Score: ${score.toFixed(4)}`);
        
        if (payload.file) {
            console.log(`File: ${payload.file}`);
        }
        
        if (payload.chunk_index !== undefined) {
            console.log(`Chunk: ${payload.chunk_index}`);
        }
        
        if (payload.text) {
            const text = payload.text.length > 200 
                ? payload.text.substring(0, 200) + '...' 
                : payload.text;
            console.log(`Text: ${text}`);
        }
        
        if (payload.tags && Array.isArray(payload.tags)) {
            console.log(`Tags: ${payload.tags.join(', ')}`);
        }

        console.log('-'.repeat(80));
    }
}

/**
 * Get embedding configuration from environment variables.
 */
async function getEmbeddingConfig() {
    const provider = process.env.EMBEDDING_PROVIDER || 'ollama';
    
    if (provider === 'ollama') {
        return {
            provider: 'ollama',
            model: process.env.OLLAMA_EMBEDDING_MODEL || 'mxbai-embed-large',
            url: process.env.OLLAMA_URL || 'http://localhost:11434',
        };
    } else if (provider === 'openrouter') {
        const apiKey = process.env.OPENROUTER_API_KEY;
        if (!apiKey) {
            throw new Error('OPENROUTER_API_KEY environment variable is required for OpenRouter provider');
        }
        return {
            provider: 'openrouter',
            model: process.env.OPENROUTER_EMBEDDING_MODEL || 'text-embedding-3-small',
            apiKey: apiKey,
        };
    } else {
        throw new Error(`Unknown embedding provider: ${provider}`);
    }
}

/**
 * Generate embedding based on provider configuration.
 */
async function generateEmbedding(text, config) {
    if (config.provider === 'ollama') {
        return await generateEmbeddingOllama(text, config.model, config.url);
    } else if (config.provider === 'openrouter') {
        return await generateEmbeddingOpenRouter(text, config.model, config.apiKey);
    } else {
        throw new Error(`Unsupported provider: ${config.provider}`);
    }
}

/**
 * Main interactive CLI function.
 */
async function main() {
    const args = process.argv.slice(2);
    const collectionName = process.env.QDRANT_COLLECTION || 'vault';
    const limit = parseInt(process.env.QUERY_LIMIT || '10');

    // Check for non-interactive mode (query passed as argument)
    if (args.length > 0) {
        const query = args.join(' ');
        await executeQuery(query, collectionName, limit);
        process.exit(0);
    }

    // Interactive mode
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
    });

    console.log('Qdrant Query CLI');
    console.log('===============\n');
    console.log(`Collection: ${collectionName}`);
    console.log(`Embedding Provider: ${process.env.EMBEDDING_PROVIDER || 'ollama'}`);
    console.log('\nEnter your query (or "exit" to quit):\n');

    const askQuery = () => {
        rl.question('> ', async (query) => {
            if (query.toLowerCase() === 'exit' || query.toLowerCase() === 'quit') {
                console.log('\nGoodbye!');
                rl.close();
                process.exit(0);
            }

            if (query.trim() === '') {
                askQuery();
                return;
            }

            try {
                await executeQuery(query, collectionName, limit);
            } catch (error) {
                console.error(`\nError: ${error.message}\n`);
            }

            console.log('\nEnter another query (or "exit" to quit):');
            askQuery();
        });
    };

    askQuery();
}

/**
 * Execute a query against Qdrant.
 */
async function executeQuery(query, collectionName, limit) {
    console.log(`\nQuerying: "${query}"\n`);
    console.log('Generating embedding...');

    try {
        // Get embedding configuration
        const embeddingConfig = await getEmbeddingConfig();

        // Generate embedding
        const embedding = await generateEmbedding(query, embeddingConfig);
        console.log(`Generated ${embedding.length}-dimensional embedding\n`);

        // Connect to Qdrant
        const client = getQdrantClient();

        // Search Qdrant
        console.log('Searching Qdrant...');
        const filter = {
            must: [
                {
                    key: 'type',
                    match: {
                        value: 'chunk'
                    }
                }
            ]
        };

        const results = await searchQdrant(client, collectionName, embedding, limit, filter);

        // Display results
        displayResults(results);

    } catch (error) {
        console.error(`\nError: ${error.message}`);
        throw error;
    }
}

// Run the script
if (require.main === module) {
    main().catch((error) => {
        console.error(`Fatal error: ${error.message}`);
        process.exit(1);
    });
}

module.exports = { 
    getQdrantClient, 
    generateEmbeddingOllama, 
    generateEmbeddingOpenRouter,
    searchQdrant,
    displayResults 
};
