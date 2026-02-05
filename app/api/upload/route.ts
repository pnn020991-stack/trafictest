import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;
    if (!file) return NextResponse.json({ error: 'No file' }, { status: 400 });

    const buffer = await file.arrayBuffer();
    const base64 = Buffer.from(buffer).toString('base64');

    // ยิงเข้า GAS โดยตรง ไม่ต้องผ่าน Header ภาษาไทย
    const response = await fetch(process.env.NEXT_PUBLIC_GAS_URL!, {
      method: 'POST',
      body: JSON.stringify({
        base64: base64,
        mimeType: "image/jpeg", // บังคับเป็นรูปภาพ
        fileName: `file_${Date.now()}.jpg`
      }),
    });

    const result = await response.json();
    return NextResponse.json({ fileId: result.fileId });

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}