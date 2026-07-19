import { NextResponse } from 'next/server';
import { prisma } from '@/db/prisma';
import { serializeBigInt } from '@/utils/serialize';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { companyName, contactPerson, email, phone, productInterest, opportunityValue } = body;

    if (!companyName || !contactPerson) {
      return NextResponse.json({ error: 'Missing required fields: companyName, contactPerson' }, { status: 400 });
    }

    const lead = await prisma.lead.create({
      data: {
        companyName,
        contactPerson,
        email: email || null,
        phone: phone || null,
        productInterest: productInterest || null,
        stage: 'LEAD',
        opportunityValue: opportunityValue ? parseFloat(opportunityValue) : 0.00,
      }
    });

    return NextResponse.json({
      success: true,
      lead: serializeBigInt(lead)
    });
  } catch (err: any) {
    console.error('API Lead Sync error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
