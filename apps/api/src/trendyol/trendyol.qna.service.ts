import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@reklamci/db';
import { PrismaService } from '../prisma/prisma.service';
import { CreditsService } from '../credits/credits.service';
import { TrendyolService } from './trendyol.service';
import { stripHtml } from './listing-score';
import { QnaQuestion, analyzeQuestions, hasPlaceholder } from './qna.ai';
import { TyQuestion, answerQuestion, fetchQuestions } from './trendyol.extra-client';

const MAX_WAITING = 40;
const MAX_ANSWERED = 120;

/** Soru-cevap analizi: temalar + ilan önerisi + cevap taslakları; cevaplar tek tek, açık onayla gönderilir. */
@Injectable()
export class TrendyolQnaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly credits: CreditsService,
    private readonly ty: TrendyolService,
  ) {}

  private async productInfo(storeId: string, questions: TyQuestion[]): Promise<Record<string, string>> {
    const mainIds = [...new Set(questions.map((q) => q.productMainId).filter((x): x is string => !!x))].slice(0, 30);
    if (!mainIds.length) return {};
    const rows = await this.prisma.trendyolProduct.findMany({
      where: { storeId, productMainId: { in: mainIds } },
      select: { title: true, description: true, attributes: true },
    });
    return Object.fromEntries(
      rows.map((r) => {
        const attrs = ((r.attributes as Array<{ attributeName?: string; attributeValue?: string }>) ?? [])
          .filter((a) => a.attributeName && a.attributeValue)
          .map((a) => `${a.attributeName}: ${a.attributeValue}`)
          .join('; ');
        return [r.title, `${attrs || 'özellik yok'} | ${stripHtml(r.description ?? '').slice(0, 400)}`];
      }),
    );
  }

  async analyze(workspaceId: string, storeId: string) {
    const store = await this.ty.store(workspaceId, storeId);
    const creds = this.ty.creds(store);
    let waiting: TyQuestion[] = [];
    let answered: TyQuestion[] = [];
    try {
      waiting = await fetchQuestions(creds, 'WAITING_FOR_ANSWER', 28, MAX_WAITING);
      answered = await fetchQuestions(creds, 'ANSWERED', 28, MAX_ANSWERED);
    } catch (err) {
      this.ty.fail(err);
    }
    if (!waiting.length && !answered.length) throw new BadRequestException('Son 4 haftada müşteri sorusu bulunamadı.');
    const toQ = (q: TyQuestion, w: boolean): QnaQuestion => ({ id: String(q.id), text: q.text, productName: q.productName, waiting: w });
    const questions = [...waiting.map((q) => toQ(q, true)), ...answered.map((q) => toQ(q, false))];
    const products = await this.productInfo(storeId, [...waiting, ...answered]);
    const result = await this.credits.charge(workspaceId, 'trendyol.qna', 1, () => analyzeQuestions(questions, products), storeId);
    const analysis = await this.prisma.trendyolQnaAnalysis.create({
      data: { storeId, questionCount: questions.length, waitingCount: waiting.length, themes: result.themes as unknown as Prisma.InputJsonValue },
    });
    const byId = new Map(waiting.map((q) => [String(q.id), q]));
    for (const a of result.answers) {
      const q = byId.get(a.questionId) as TyQuestion;
      const base = { draft: a.text, questionText: q.text, productName: q.productName ?? null, askedAt: q.creationDate ? new Date(q.creationDate) : null };
      // Gönderilmiş cevabın üzerine yazma
      await this.prisma.trendyolAnswerDraft.upsert({
        where: { storeId_questionId: { storeId, questionId: a.questionId } },
        create: { storeId, questionId: a.questionId, ...base },
        update: { ...base, status: 'DRAFT', error: null },
      });
    }
    await this.prisma.trendyolAnswerDraft.deleteMany({ where: { storeId, status: { not: 'SENT' }, questionId: { notIn: [...byId.keys()] } } });
    return this.state(workspaceId, storeId, analysis.id);
  }

  async state(workspaceId: string, storeId: string, analysisId?: string) {
    await this.ty.store(workspaceId, storeId);
    const [analysis, drafts] = await Promise.all([
      this.prisma.trendyolQnaAnalysis.findFirst({ where: { storeId, ...(analysisId ? { id: analysisId } : {}) }, orderBy: { createdAt: 'desc' } }),
      this.prisma.trendyolAnswerDraft.findMany({ where: { storeId }, orderBy: [{ status: 'asc' }, { askedAt: 'desc' }], take: 100 }),
    ]);
    return { analysis, drafts: drafts.map((d) => ({ ...d, needsEdit: hasPlaceholder(d.draft) })) };
  }

  /** TEK bir cevabı gerçek müşteriye gönderir. `confirm: true` zorunlu. */
  async send(workspaceId: string, storeId: string, draftId: string, dto: { text?: string; confirm?: boolean }) {
    if (dto.confirm !== true) throw new BadRequestException('Cevap göndermek için açık onay gerekli.');
    const store = await this.ty.store(workspaceId, storeId);
    const draft = await this.prisma.trendyolAnswerDraft.findFirst({ where: { id: draftId, storeId } });
    if (!draft) throw new NotFoundException('Cevap taslağı bulunamadı.');
    if (draft.status === 'SENT') throw new BadRequestException('Bu soru zaten cevaplandı.');
    const text = String(dto.text ?? draft.draft).trim();
    if (text.length < 10 || text.length > 2000) throw new BadRequestException('Cevap 10-2000 karakter olmalı.');
    if (hasPlaceholder(text)) throw new BadRequestException('Cevapta doldurulmamış [ ] alan var; önce düzenleyin.');
    try {
      const answerId = await answerQuestion(this.ty.creds(store), draft.questionId, text);
      return await this.prisma.trendyolAnswerDraft.update({ where: { id: draftId }, data: { draft: text, status: 'SENT', answerId, sentAt: new Date(), error: null } });
    } catch (err) {
      await this.prisma.trendyolAnswerDraft.update({ where: { id: draftId }, data: { draft: text, status: 'FAILED', error: (err as Error).message.slice(0, 300) } });
      this.ty.fail(err);
    }
  }
}
