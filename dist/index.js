#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema, ErrorCode, McpError, } from "@modelcontextprotocol/sdk/types.js";
import { readFile } from "fs/promises";
import { existsSync } from "fs";
const KOLOSAL_API_URL = "https://api.kolosal.ai/ocr";
/**
 * Check if a string is a URL
 */
function isUrl(str) {
    return str.startsWith("http://") || str.startsWith("https://");
}
/**
 * Check if a string is a local file path
 */
function isFilePath(str) {
    // Check if it looks like a file path and exists on the filesystem
    return ((str.startsWith("/") || str.startsWith("./") || str.startsWith("../") || /^[A-Za-z]:/.test(str)) &&
        existsSync(str));
}
/**
 * Get MIME type from file extension
 */
function getMimeType(filePath) {
    const ext = filePath.toLowerCase().split('.').pop();
    const mimeTypes = {
        'jpg': 'image/jpeg',
        'jpeg': 'image/jpeg',
        'png': 'image/png',
        'gif': 'image/gif',
        'webp': 'image/webp',
        'bmp': 'image/bmp',
    };
    return mimeTypes[ext || ''] || 'image/jpeg';
}
/**
 * Read a local file and convert to base64 with data URI
 */
async function readFileAsBase64(filePath) {
    const buffer = await readFile(filePath);
    const base64 = buffer.toString("base64");
    const mimeType = getMimeType(filePath);
    return `data:${mimeType};base64,${base64}`;
}
/**
 * Download an image from URL and convert to base64 with data URI
 */
async function downloadImageAsBase64(url) {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Failed to download image: ${response.status} ${response.statusText}`);
    }
    const contentType = response.headers.get('content-type') || 'image/jpeg';
    const arrayBuffer = await response.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");
    return `data:${contentType};base64,${base64}`;
}
/**
 * Analyze an image using Kolosal OCR API with custom schema
 */
async function analyzeImage(imageData, description, apiKey) {
    // Build custom schema based on user's description (OpenAI structured output format)
    const customSchema = {
        name: "ImageAnalysis",
        strict: true,
        schema: {
            type: "object",
            properties: {
                analysis: {
                    type: "string",
                    description: description,
                },
                details: {
                    type: "array",
                    items: { type: "string" },
                    description: "Key observations and details about the image",
                },
            },
            required: ["analysis", "details"],
            additionalProperties: false,
        },
    };
    const requestBody = {
        image_data: imageData,
        custom_schema: customSchema,
        auto_fix: true,
    };
    const response = await fetch(KOLOSAL_API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(requestBody),
    });
    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Kolosal API error: ${response.status} - ${errorText}`);
    }
    const result = (await response.json());
    // Check for explicit error
    if (result.error) {
        throw new Error(`Kolosal API returned error: ${result.error}`);
    }
    // Check for success flag if present
    if (result.success === false) {
        throw new Error(`Kolosal API returned error: ${JSON.stringify(result)}`);
    }
    // Format the response for AI consumption
    // Handle both wrapped (result.analysis) and direct (analysis) response formats
    const analysis = result.result?.analysis || result.analysis || "No analysis available";
    const details = result.result?.details || result.details || [];
    let formattedResponse = `## Image Analysis\n\n${analysis}`;
    if (details.length > 0) {
        formattedResponse += `\n\n## Details\n`;
        details.forEach((detail, index) => {
            formattedResponse += `${index + 1}. ${detail}\n`;
        });
    }
    return formattedResponse;
}
/**
 * Validate that the input arguments match the expected schema
 */
function isValidArgs(args) {
    if (typeof args !== "object" || args === null) {
        return false;
    }
    const obj = args;
    return typeof obj.image === "string" && typeof obj.description === "string";
}
// Create the MCP server
const server = new Server({
    name: "kolosal-vision",
    version: "1.0.0",
}, {
    capabilities: {
        tools: {},
    },
});
// Handle list tools request
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [
            {
                name: "analyze_image",
                description: "Analyze an image using Kolosal Vision AI. Provide an image (URL or base64-encoded) and a description of what you want to know about it. The tool will return a detailed analysis based on your query.",
                inputSchema: {
                    type: "object",
                    properties: {
                        image: {
                            type: "string",
                            description: "The image to analyze. Can be a URL (http:// or https://) that will be downloaded, a local file path, or base64-encoded image data. When the user references an image with @ (e.g., @path/to/image.png), use the resolved file path directly.",
                        },
                        description: {
                            type: "string",
                            description: "What you want to analyze or check in the image. Examples: 'What objects are in this image?', 'Describe the scene in detail', 'Extract any visible text', 'What is the main subject?'",
                        },
                    },
                    required: ["image", "description"],
                },
            },
        ],
    };
});
// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    if (request.params.name !== "analyze_image") {
        throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${request.params.name}`);
    }
    const args = request.params.arguments;
    if (!isValidArgs(args)) {
        throw new McpError(ErrorCode.InvalidParams, "Invalid arguments: 'image' and 'description' are required strings");
    }
    const apiKey = process.env.KOLOSAL_API_KEY;
    if (!apiKey) {
        throw new McpError(ErrorCode.InternalError, "KOLOSAL_API_KEY environment variable is not set");
    }
    try {
        let imageData;
        // Check if image is a URL, file path, or base64
        if (isUrl(args.image)) {
            imageData = await downloadImageAsBase64(args.image);
        }
        else if (isFilePath(args.image)) {
            imageData = await readFileAsBase64(args.image);
        }
        else {
            // Assume it's already base64
            imageData = args.image;
        }
        const result = await analyzeImage(imageData, args.description, apiKey);
        return {
            content: [
                {
                    type: "text",
                    text: result,
                },
            ],
        };
    }
    catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return {
            content: [
                {
                    type: "text",
                    text: `Error analyzing image: ${errorMessage}`,
                },
            ],
            isError: true,
        };
    }
});
// Start the server
async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("Kolosal Vision MCP server running on stdio");
}
main().catch((error) => {
    console.error("Fatal error:", error);
    process.exit(1);
});
//# sourceMappingURL=index.js.map