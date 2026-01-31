import { NextRequest, NextResponse } from 'next/server';
import { readFileSync, existsSync, statSync } from 'fs';
import { normalize, resolve } from 'path';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const path = searchParams.get('path');

    if (!path) {
      return new NextResponse(errorHtml('Path parameter is required'), {
        status: 400,
        headers: { 'Content-Type': 'text/html' },
      });
    }

    // Security: Normalize the path to prevent directory traversal attacks
    const normalizedPath = normalize(path);
    const absolutePath = resolve(normalizedPath);

    // Check if file exists
    if (!existsSync(absolutePath)) {
      return new NextResponse(errorHtml('File not found'), {
        status: 404,
        headers: { 'Content-Type': 'text/html' },
      });
    }

    // Check if it's a file (not a directory)
    const stats = statSync(absolutePath);
    if (!stats.isFile()) {
      return new NextResponse(errorHtml('Path is not a file'), {
        status: 400,
        headers: { 'Content-Type': 'text/html' },
      });
    }

    // Read file content
    const content = readFileSync(absolutePath, 'utf-8');
    const filename = path.split('/').pop();

    // Return HTML page with file content
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(filename || 'File')}</title>
  <style>
    body {
      font-family: system-ui, -apple-system, sans-serif;
      margin: 0;
      padding: 20px;
      background: #1a1a1a;
      color: #e0e0e0;
    }
    h1 {
      font-size: 1.2rem;
      color: #888;
      margin-bottom: 20px;
      font-weight: normal;
    }
    pre {
      background: #0d0d0d;
      padding: 20px;
      border-radius: 8px;
      overflow-x: auto;
      white-space: pre-wrap;
      word-wrap: break-word;
      font-family: 'SF Mono', Monaco, 'Courier New', monospace;
      font-size: 14px;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <h1>${escapeHtml(absolutePath)}</h1>
  <pre>${escapeHtml(content)}</pre>
</body>
</html>`;

    return new NextResponse(html, {
      headers: { 'Content-Type': 'text/html' },
    });
  } catch (error) {
    console.error('Error reading file:', error);
    return new NextResponse(errorHtml('Internal server error'), {
      status: 500,
      headers: { 'Content-Type': 'text/html' },
    });
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function errorHtml(message: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Error</title>
  <style>
    body {
      font-family: system-ui, sans-serif;
      display: flex;
      justify-content: center;
      align-items: center;
      height: 100vh;
      margin: 0;
      background: #1a1a1a;
      color: #e0e0e0;
    }
  </style>
</head>
<body>
  <h1>${escapeHtml(message)}</h1>
</body>
</html>`;
}
