import { NextRequest, NextResponse } from "next/server";
import { searchGoogleLeads } from "@/lib/google-scraper";
import { enforceRateLimit } from "@/lib/rate-limit";
import { searchSchema } from "@/lib/schemas";
import { updateDb } from "@/lib/store";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = searchSchema.safeParse({
      niche: body.niche,
      region: body.region,
      pages: Number(body.pages),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Parâmetros inválidos." },
        { status: 400 },
      );
    }

    const ipKey =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    const rateKey = `${ipKey}:${parsed.data.niche}:${parsed.data.region}`;
    const rateLimit = enforceRateLimit(rateKey, {
      limit: 12,
      windowMs: 10 * 60 * 1000,
    });

    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error:
            "Você atingiu o limite temporário de buscas. Tente novamente em alguns minutos.",
        },
        { status: 429 },
      );
    }

    const result = await Promise.race([
      searchGoogleLeads({
        niche: parsed.data.niche,
        region: parsed.data.region,
        pagesRequested: parsed.data.pages,
      }),
      new Promise<never>((_, reject) => {
        setTimeout(() => {
          reject(
            new Error(
              "A busca demorou mais do que o esperado. Tente novamente com menos páginas ou refaça a consulta.",
            ),
          );
        }, 30000);
      }),
    ]);

    await updateDb((db) => {
      db.searchLogs.push({
        id: crypto.randomUUID(),
        niche: parsed.data.niche,
        region: parsed.data.region,
        requestedPages: parsed.data.pages,
        grantedPages: result.grantedPages,
        leadCount: result.leads.length,
        createdAt: new Date().toISOString(),
      });
      return db;
    });

    return NextResponse.json({
      leads: result.leads,
      meta: {
        requestedPages: parsed.data.pages,
        grantedPages: result.grantedPages,
        query: result.query,
        note: result.note,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Não foi possível completar a busca agora.",
      },
      { status: 500 },
    );
  }
}
