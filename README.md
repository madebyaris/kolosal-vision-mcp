# Kolosal Vision MCP Server

An MCP (Model Context Protocol) server that provides AI-powered image analysis using the Kolosal Vision API.

## Features

- **Image Analysis**: Analyze images with natural language queries
- **URL Support**: Automatically downloads images from URLs
- **Base64 Support**: Accepts base64-encoded images directly
- **Detailed Responses**: Returns structured analysis with key observations

## Installation

```bash
npm install
npm run build
```

## Configuration

Set your Kolosal API key as an environment variable:

```bash
export KOLOSAL_API_KEY="kol__your_api_key_here"
```

You can get an API key from [Kolosal AI](https://kolosal.ai).

## Usage

### With Cursor IDE

Add this configuration to your Cursor settings (`~/.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "kolosal-vision": {
      "command": "node",
      "args": ["/path/to/kolosal-mcp-vision/dist/index.js"],
      "env": {
        "KOLOSAL_API_KEY": "kol__your_api_key_here"
      }
    }
  }
}
```

### With Claude Desktop

Add this to your Claude Desktop config (`~/Library/Application Support/Claude/claude_desktop_config.json` on macOS):

```json
{
  "mcpServers": {
    "kolosal-vision": {
      "command": "node",
      "args": ["/path/to/kolosal-mcp-vision/dist/index.js"],
      "env": {
        "KOLOSAL_API_KEY": "kol__your_api_key_here"
      }
    }
  }
}
```

## Tool: `analyze_image`

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `image` | string | Yes | Image URL (http/https) or base64-encoded image data |
| `description` | string | Yes | What to analyze in the image (e.g., "What objects are in this image?") |

### Example Usage

**Analyze an image from URL:**
```
Use the analyze_image tool with:
- image: "https://example.com/photo.jpg"
- description: "Describe what you see in this image in detail"
```

**Analyze a local image (base64):**
```
Use the analyze_image tool with:
- image: "<base64-encoded-image-data>"
- description: "What is the main subject of this image?"
```

### Example Prompts

- "What objects are in this image?"
- "Describe the scene in detail"
- "Extract any visible text"
- "What is the main subject?"
- "Describe the colors and composition"
- "Are there any people in this image? If so, describe what they're doing"

## Development

```bash
# Install dependencies
npm install

# Build
npm run build

# Watch mode for development
npm run dev
```

## License

MIT
