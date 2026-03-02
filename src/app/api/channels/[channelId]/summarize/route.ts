import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

import { currentProfile } from "@/lib/current-profile";
import { db } from "@/lib/db";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

export async function GET(
  req: Request,
  props: { params: Promise<{ channelId: string }> }
) {
  try {
    const profile = await currentProfile();
    const { channelId } = await props.params;

    if (!profile) return new NextResponse("Unauthorized", { status: 401 });
    if (!channelId) return new NextResponse("Channel ID missing", { status: 400 });

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json({ summary: "⚠️ Provide your GEMINI_API_KEY in the `.env` file to enable AI Catch Me Up summaries!" });
    }

    const messages = await db.message.findMany({
      take: 100,
      where: { channelId },
      orderBy: { createdAt: "desc" },
      include: { member: { include: { profile: true } } }
    });

    if (messages.length === 0) {
      return NextResponse.json({ summary: "No messages in this chat to summarize yet." });
    }

    const formattedMessages = [...messages].reverse().map((m: any) => `${m.member.profile.name}: ${m.content}`).join("\n");

    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const prompt = `Summarize the following chat conversation strictly into a short, concise, and clean bulleted list of decisions made, links shared, and action items. Do not include conversational fluff. Ensure it is nicely formatted in Markdown.\n\nConversation:\n${formattedMessages}`;

    const result = await model.generateContent(prompt);
    
    if (!result || !result.response) {
      throw new Error("No response from Gemini API (Blocked or empty)");
    }

    const summary = result.response.text();

    if (!summary) {
      return NextResponse.json({ summary: "AI was unable to summarize this conversation. It might be filtered or empty." });
    }

    return NextResponse.json({ summary });

  } catch (error: any) {
    console.error("[SUMMARIZE_GET] Error Details:", error);
    return NextResponse.json({ 
      error: error.message || "Internal Server Error",
      details: error.response?.data || "Check your API key and network."
    }, { status: 500 });
  }
}
