# Qdrant Scripts

Collection of Node.js scripts for querying and managing the Qdrant vector database.

## Setup

1. Install dependencies:

    ```bash
    npm install
    ```

1. Configure environment variables (optional):

    ```bash
    # Copy the example environment file
    cp .env.example .env

    # Edit .env with your configuration
    # The scripts will automatically load variables from .env file
    ```

**Note:** All scripts support loading environment variables from a `.env` file using `dotenv`. You can also set environment variables directly in your shell or system.

## Scripts

### qdrant-tags-collection.js

Queries the Qdrant 'vault' collection to retrieve all points with type "tag" and displays them.

**Usage:**

```bash
# Display tags in formatted text
node qdrant-tags-collection.js
# or
npm run tags

# Display tags as JSON
node qdrant-tags-collection.js --json
# or
npm run tags:json

# Query a different collection
node qdrant-tags-collection.js --collection my_collection
```

**Example Output:**

```bash
249907611813337880 abort 1
6954047689386 ai 2
229483573750074 api 108
...
```

### qdrant-documents.js

Queries the Qdrant 'vault' collection to retrieve all points with type "chunk", groups them by file, and displays each file with its chunk count.

**Usage:**

```bash
# Display files with chunk counts
node qdrant-documents.js
# or
npm run documents

# Display files as JSON
node qdrant-documents.js --json
# or
npm run documents:json

# Query a different collection
node qdrant-documents.js --collection my_collection
```

**Example Output:**
```
_meta/documentation-trackers/_template.md 7
_meta/documentation-trackers/OrthancRelay.md 9
DentalRay/Database/tasks/Relationship Aware Table Exporter.md 14
...
```

### qdrant-query.js

Interactive CLI tool to query the Qdrant vault collection using semantic search. Takes user input, generates embeddings, and searches the collection.

**Usage:**

```bash
# Interactive mode (prompts for queries)
node qdrant-query.js
# or
npm run query

# Non-interactive mode (query as argument)
node qdrant-query.js "What is DICOM?"
```

**Environment Variables:**

| Variable                     | Description                                  | Default                  |
|------------------------------|----------------------------------------------|--------------------------|
| `EMBEDDING_PROVIDER`         | Embedding provider: `ollama` or `openrouter` | `ollama`                 |
| `OLLAMA_URL`                 | Ollama API URL                               | `http://localhost:11434` |
| `OLLAMA_EMBEDDING_MODEL`     | Ollama embedding model                       | `mxbai-embed-large`      |
| `OPENROUTER_API_KEY`         | OpenRouter API key (required for OpenRouter) | -                        |
| `OPENROUTER_EMBEDDING_MODEL` | OpenRouter embedding model                   | `text-embedding-3-small` |
| `QDRANT_URL`                 | Qdrant API URL                               | `http://localhost:6333`  |
| `QDRANT_COLLECTION`          | Collection name to query                     | `vault`                  |
| `QUERY_LIMIT`                | Number of results to return                  | `10`                     |

**Example Usage:**

```bash
# Using Ollama (default)
export EMBEDDING_PROVIDER=ollama
export OLLAMA_URL=http://localhost:11434
node qdrant-query.js

# Using OpenRouter
export EMBEDDING_PROVIDER=openrouter
export OPENROUTER_API_KEY=your-api-key-here
export OPENROUTER_EMBEDDING_MODEL=text-embedding-3-small
node qdrant-query.js

# Non-interactive query
node qdrant-query.js "How does Orthanc handle DICOM files?"
```

**Example Output:**

```bash
Qdrant Query CLI
===============

Collection: vault
Embedding Provider: ollama

Enter your query (or "exit" to quit):

> What is DICOM?

Querying: "What is DICOM?"

Generating embedding...
Generated 1024-dimensional embedding

Searching Qdrant...

Found 10 results:

================================================================================

[1] Score: 0.8234
File: DentalRay/Orthanc/DICOM Overview.md
Chunk: 0
Text: DICOM (Digital Imaging and Communications in Medicine) is a standard for handling, storing, printing, and transmitting information in medical imaging...
Tags: dicom, medical-imaging, orthanc
--------------------------------------------------------------------------------
...
```

**Note:** The `vault` collection uses 1536-dimensional vectors. If using Ollama (which generates 1024-dimensional vectors), you may need to use a different collection like `vault-ollama` that matches the embedding dimensions, or use OpenRouter which supports 1536 dimensions.

## Environment Variables

All scripts automatically load environment variables from a `.env` file in the project root. See `.env.example` for all available options.

**Common Variables:**

- `QDRANT_URL` - Qdrant API URL (default: `http://localhost:6333`)
- `QDRANT_COLLECTION` - Collection name (default: `vault`)
- `EMBEDDING_PROVIDER` - Embedding provider: `ollama` or `openrouter` (default: `ollama`)

**For qdrant-query.js:**

- `OLLAMA_URL` - Ollama API URL (default: `http://localhost:11434`)
- `OLLAMA_EMBEDDING_MODEL` - Ollama model (default: `mxbai-embed-large`)
- `OPENROUTER_API_KEY` - OpenRouter API key (required for OpenRouter)
- `OPENROUTER_EMBEDDING_MODEL` - OpenRouter model (default: `text-embedding-3-small`)
- `QUERY_LIMIT` - Number of results (default: `10`)

## Connection Details

The scripts connect to Qdrant via:

- **URL**: `http://localhost:6333` (default, direct port access)
- **Collection**: `vault` (default)
- **Override**: Set `QDRANT_URL` environment variable or use `.env` file

## Requirements

- Node.js 18+ (for native `fetch` API support)
- @qdrant/js-client-rest package
- dotenv package (automatically installed)
- Access to Qdrant instance (default: `http://localhost:6333`)
- For `qdrant-query.js`: Access to Ollama or OpenRouter for embedding generation