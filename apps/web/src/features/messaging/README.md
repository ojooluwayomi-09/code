# messaging (web feature)

**Purpose:** chat between a school team and a teacher about an application. It has:
- the inbox at `/messages`
- a conversation page at `/messages/[id]` that refreshes every 5 seconds while open and pauses when the tab is hidden
- **Message** buttons on the school's candidate page and the teacher's tracker
- **Messages** with an unread count in the headers

**Talks to:** API `messaging` module via `messagingRoutes`.

- `index.ts` → `Inbox`, `ConversationView` (client), `MessageButton` (client)
- `server/index.ts` → `getInbox`, `getConversation` (opening marks it read), `getUnreadMessages`, `MessagesLink`
