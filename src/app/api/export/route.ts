import { NextResponse } from "next/server";
import { generateCsv, generateXlsx } from "@/lib/export";
import { exportSchema } from "@/lib/schemas";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = exportSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Exportacao invalida." },
        { status: 400 },
      );
    }

    const buffer =
      parsed.data.format === "csv"
        ? generateCsv(parsed.data.leads)
        : generateXlsx(parsed.data.leads);

    return new NextResponse(buffer, {
      headers: {
        "content-type":
          parsed.data.format === "csv"
            ? "text/csv; charset=utf-8"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="leadsgoole-export.${parsed.data.format}"`,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Nao foi possivel exportar os leads." },
      { status: 500 },
    );
  }
}
