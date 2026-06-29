import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { image_url, object, api_key } = body;

    if (!image_url || !object) {
      return NextResponse.json(
        { error: "Missing required fields: image_url and object" },
        { status: 400 }
      );
    }

    // Resolve API key: Use body-provided key first, then environment variable
    const authKey = api_key || process.env.MOONDREAM_API_KEY || "";
    
    // Resolve Endpoint: Check environment URL or use standard cloud endpoint
    const endpoint = process.env.MOONDREAM_API_URL || "https://api.moondream.ai/v1";
    const detectUrl = `${endpoint.replace(/\/$/, "")}/detect`;

    console.log(`[PROXY] Forwarding /detect call to: ${detectUrl}`);

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (authKey) {
      headers["X-Moondream-Auth"] = authKey;
    }

    const response = await fetch(detectUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        image_url,
        object,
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
    console.error("[PROXY ERROR] Error in /api/detect:", error);
    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
