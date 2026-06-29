import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { image_url, question, api_key } = body;

    if (!image_url || !question) {
      return NextResponse.json(
        { error: "Missing required fields: image_url and question" },
        { status: 400 }
      );
    }

    // Resolve API key: Use body-provided key first (local storage fallback), then environment variable
    const authKey = api_key || process.env.MOONDREAM_API_KEY || "";
    
    // Resolve Endpoint: Check environment URL or use standard cloud endpoint
    const endpoint = process.env.MOONDREAM_API_URL || "https://api.moondream.ai/v1";
    const queryUrl = `${endpoint.replace(/\/$/, "")}/query`;

    console.log(`[PROXY] Forwarding /query call to: ${queryUrl}`);

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (authKey) {
      headers["X-Moondream-Auth"] = authKey;
    }

    const response = await fetch(queryUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        image_url,
        question,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return NextResponse.json(
        { error: `Moondream API error: ${response.status} - ${errorText}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: any) {
    console.error("[PROXY ERROR] Error in /api/query:", error);
    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
