import {
  getAllConversations,
  ConversationWithProject,
} from "./actions";
import { ConversationViewer } from "./ConversationViewer";

export default async function Home() {
  const conversations = await getAllConversations();

  return (
    <div className="flex h-screen">
      <ConversationViewer conversations={conversations} />
    </div>
  );
}
