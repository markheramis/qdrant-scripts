#!/usr/bin/env node
/**
 * Qdrant Documents Script
 * 
 * This script queries the Qdrant 'vault' collection to retrieve all points
 * with type "chunk", groups them by file, and displays the file path with
 * the count of chunks for each file.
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
 * Retrieve all points with type "chunk" from the specified collection.
 * 
 * @param {QdrantClient} client - Qdrant client instance
 * @param {string} collectionName - Name of the collection to query (default: "vault")
 * @returns {Promise<Array>} List of points with their payloads
 */
async function getChunkPoints(client, collectionName = 'vault') {
    // Create filter for type = "chunk"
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
    
    const points = [];
    let offset = null;
    
    while (true) {
        // Scroll request
        const scrollResult = await client.scroll(collectionName, {
            filter: filter,
            limit: 100, // Fetch in batches of 100
            offset: offset,
            with_payload: true,
            with_vector: false, // We don't need vectors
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
 * Group chunks by file and count them.
 * 
 * @param {Array} points - List of chunk points
 * @returns {Object} Object with file paths as keys and chunk counts as values
 */
function groupChunksByFile(points) {
    const fileCounts = {};
    
    for (const point of points) {
        const file = point.payload?.file || 'N/A';
        if (fileCounts[file]) {
            fileCounts[file]++;
        } else {
            fileCounts[file] = 1;
        }
    }
    
    return fileCounts;
}

/**
 * Display files with their chunk counts.
 * 
 * @param {Object} fileCounts - Object with file paths as keys and chunk counts as values
 */
function displayFiles(fileCounts) {
    if (Object.keys(fileCounts).length === 0) {
        console.log('No files found in the collection.');
        return;
    }
    
    // Sort by file path for better readability
    const sortedFiles = Object.entries(fileCounts).sort((a, b) => {
        return a[0].localeCompare(b[0]);
    });
    
    for (const [file, count] of sortedFiles) {
        // Output format: "{file} {chunk count}"
        console.log(`${file} ${count}`);
    }
}

/**
 * Display files as JSON.
 * 
 * @param {Object} fileCounts - Object with file paths as keys and chunk counts as values
 */
function displayFilesJson(fileCounts) {
    const files = Object.entries(fileCounts).map(([file, count]) => ({
        file: file,
        chunk_count: count
    }));
    
    const output = {
        total_files: files.length,
        total_chunks: Object.values(fileCounts).reduce((sum, count) => sum + count, 0),
        files: files.sort((a, b) => a.file.localeCompare(b.file))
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
        
        console.log(`Querying collection '${collectionName}' for chunk points...`);
        
        // Get chunk points
        const points = await getChunkPoints(client, collectionName);
        
        // Group by file and count chunks
        const fileCounts = groupChunksByFile(points);
        
        // Display results
        if (jsonOutput) {
            displayFilesJson(fileCounts);
        } else {
            displayFiles(fileCounts);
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

module.exports = { getQdrantClient, getChunkPoints, groupChunksByFile, displayFiles, displayFilesJson };
