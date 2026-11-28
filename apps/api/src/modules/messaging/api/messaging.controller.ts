import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { messagingRoutes as routes, type Conversation, type ConversationSummary, type Message } from '@r2t/contracts';
import { ZodBody, ZodQuery } from '../../../core/http/zod-body.pipe';
import { CurrentUser, type AuthUser } from '../../../core/security';
import {
  GetConversationUseCase, InboxUseCase, OpenConversationUseCase, PollMessagesUseCase, SendMessageUseCase,
} from '../use-cases/conversation.use-cases';

/** Access is checked per conversation (teacher of the application, or the school's team). Route order: unread-count before :id. */
@Controller()
export class MessagingController {
  constructor(
    private readonly inboxUseCase: InboxUseCase,
    private readonly open: OpenConversationUseCase,
    private readonly getOne: GetConversationUseCase,
    private readonly pollUseCase: PollMessagesUseCase,
    private readonly sendUseCase: SendMessageUseCase,
  ) {}

  @Get(routes.inbox.path)
  async inbox(@CurrentUser() user: AuthUser): Promise<{ items: ConversationSummary[] }> {
    return { items: await this.inboxUseCase.execute(user.id) };
  }

  @Get(routes.unreadCount.path)
  async unread(@CurrentUser() user: AuthUser): Promise<{ unread: number }> {
    return { unread: await this.inboxUseCase.unreadCount(user.id) };
  }

  @Post(routes.openForApplication.path)
  @HttpCode(200)
  openFor(@CurrentUser() user: AuthUser, @Param('applicationId', ParseUUIDPipe) applicationId: string): Promise<{ id: string }> {
    return this.open.execute(user.id, applicationId);
  }

  @Get(routes.get.path)
  get(@CurrentUser() user: AuthUser, @Param('conversationId', ParseUUIDPipe) id: string): Promise<Conversation> {
    return this.getOne.execute(user.id, id);
  }

  @Get(routes.poll.path)
  poll(@CurrentUser() user: AuthUser, @Param('conversationId', ParseUUIDPipe) id: string, @Query(new ZodQuery(routes.poll.query)) q: { after?: string }) {
    return this.pollUseCase.execute(user.id, id, q.after);
  }

  @Post(routes.send.path)
  send(@CurrentUser() user: AuthUser, @Param('conversationId', ParseUUIDPipe) id: string, @Body(new ZodBody(routes.send.body)) body: { body: string }): Promise<Message> {
    return this.sendUseCase.execute(user.id, id, body.body);
  }
}
