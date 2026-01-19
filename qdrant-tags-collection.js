#!/usr/bin/env node
/**
 * Qdrant Tags Collection Script
 * 
 * This script queries the Qdrant 'vault' collection to retrieve all points
 * with type "tag" and displays them in a readable format.
 * 
 * Similar to SQL: SELECT tag FROM vault WHERE type = "tag"
 */

// Load environment variables from .env file
require('dotenv').config();

const { QdrantClient } = require('@qdrant/js-client-rest');

/**
 * Create and return a Qdrant client instance.
 * 
 * Uses HTTP on localhost:6333 for local development (direct port access).
 * Can be overridden with QDRANT_URL environment variable.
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
 * Retrieve all points with type "tag" from the specified collection.
 * 
 * @param {QdrantClient} client - Qdrant client instance
 * @param {string} collectionName - Name of the collection to query (default: "vault")
 * @returns {Promise<Array>} List of points with their payloads
 */
async function getTagPoints(client, collectionName = 'vault') {
    // Create filter for type = "tag"
    const filter = {
        must: [
            {
                key: 'type',
                match: {
                    value: 'tag'
                }
            }
        ]
    };
    
    const points = [];
    let offset = null;
    
    while (true) {
        // Scroll request
        const scrollResult = await client.scroll(collectionName, {
            filter: filter,
            limit: 100, // Fetch in batches of 100
            offset: offset,
            with_payload: true,
            with_vector: false, // We don't need vectors for tags
        });
        
        const batchPoints = scrollResult.points || [];
        const nextOffset = scrollResult.next_page_offset;
        
        if (batchPoints.length === 0) {
            break;
        }
        
        // Convert points to simpler format
        for (const point of batchPoints) {
            points.push({
                id: point.id,
                payload: point.payload
            });
        }
        
        if (nextOffset === null || nextOffset === undefined) {
            break;
        }
        
        offset = nextOffset;
    }
    
    return points;
}

/**
 * Display tag points in a simple format: "{ID} {tag} {number of documents with the tag}"
 * 
 * @param {Array} points - List of point dictionaries
 */
function displayTags(points) {
    if (points.length === 0) {
        console.log('No tag points found in the collection.');
        return;
    }
    
    // Sort by tag name for better readability
    const sortedPoints = points.sort((a, b) => {
        const tagA = a.payload?.tag || '';
        const tagB = b.payload?.tag || '';
        return tagA.localeCompare(tagB);
    });
    
    for (const point of sortedPoints) {
        const payload = point.payload || {};
        const tag = payload.tag || 'N/A';
        const count = payload.count !== undefined ? payload.count : 0;
        
        // Output format: "{ID} {tag} {number of documents with the tag}"
        console.log(`${point.id} ${tag} ${count}`);
    }
}

/**
 * Display tag points as JSON.
 * 
 * @param {Array} points - List of point dictionaries
 */
function displayTagsJson(points) {
    const output = {
        total: points.length,
        tags: points.map(point => ({
            id: point.id,
            tag: point.payload?.tag || null,
            count: point.payload?.count || null,
            indexed_at: point.payload?.indexed_at || null,
        }))
    };
    
    console.log(JSON.stringify(output, null, 2));
}

/**
 * Main function to execute the script.
 */
async function main() {
    const args = process.argv.slice(2);
    const jsonOutput = args.includes('--json');
    const collectionIndex = args.indexOf('--collection');
    const collectionName = collectionIndex !== -1 && args[collectionIndex + 1]
        ? args[collectionIndex + 1]
        : 'vault';
    
    try {
        // Connect to Qdrant
        console.log('Connecting to Qdrant...');
        const client = getQdrantClient();
        
        // Verify collection exists
        const collections = await client.getCollections();
        const collectionNames = collections.collections.map(c => c.name);
        
        if (!collectionNames.includes(collectionName)) {
            console.error(`Error: Collection '${collectionName}' not found.`);
            console.error(`Available collections: ${collectionNames.join(', ')}`);
            process.exit(1);
        }
        
        console.log(`Querying collection '${collectionName}' for tag points...`);
        
        // Get tag points
        const points = await getTagPoints(client, collectionName);
        
        // Display results
        if (jsonOutput) {
            displayTagsJson(points);
        } else {
            displayTags(points);
        }
        
        console.log('\nDone!');
        
    } catch (error) {
        console.error(`Error: ${error.message}`, error);
        process.exit(1);
    }
}

// Run the script
if (require.main === module) {
    main();
}

module.exports = { getQdrantClient, getTagPoints, displayTags, displayTagsJson };
