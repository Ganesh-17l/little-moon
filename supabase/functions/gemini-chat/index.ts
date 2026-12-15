// Supabase Edge Function: Secure Gemini AI Companion Proxy
// Deploy command: supabase functions deploy gemini-chat --no-verify-jwt (or with auth verification)
// Environment variable: supabase secrets set GEMINI_API_KEY=your_key_here

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY') || '';
const PRIMARY_MODEL = 'gemini-3.5-flash';
const MAX_HISTORY_ITEMS = 20;

serve(async (req) => {
  // 1. CORS Preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    if (!GEMINI_API_KEY) {
      return new Response(
        JSON.stringify({ error: 'GEMINI_API_KEY secret is not configured on server.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 2. Validate Request Body
    const body = await req.json();
    const { contents, generationConfig } = body;

    if (!contents || !Array.isArray(contents) || contents.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Invalid payload: contents array is required.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Bound conversation size to prevent excessive token abuse
    const boundedContents = contents.slice(-MAX_HISTORY_ITEMS);

    // 3. Forward streaming request to Google Gemini
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${PRIMARY_MODEL}:streamGenerateContent?alt=sse&key=${GEMINI_API_KEY}`;

    const geminiRes = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: boundedContents,
        generationConfig: generationConfig || {
          temperature: 0.85,
          topP: 0.95,
          maxOutputTokens: 600,
        },
      }),
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      console.error(`Gemini backend error (${geminiRes.status}):`, errText);

      return new Response(
        JSON.stringify({
          error: `Gemini service returned status ${geminiRes.status}`,
          code: geminiRes.status,
        }),
        {
          status: geminiRes.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // 4. Stream response body directly back to client as Server-Sent Events
    return new Response(geminiRes.body, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (err) {
    console.error('Edge function handler exception:', err.message);
    return new Response(
      JSON.stringify({ error: 'Internal server error processing companion request.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
