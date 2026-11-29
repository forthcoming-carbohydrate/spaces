import { Link } from "@tanstack/react-router";
import { MessageSquare } from "lucide-react";
import { useState } from "react";
import { spaceKindMeta } from "@/components/space-icons";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useSpaces } from "@/lib/spaces";

export function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const spaces = useSpaces();
  const [query, setQuery] = useState("");
  const q = query.toLowerCase();
  const close = () => onOpenChange(false);

  const matchedSpaces = spaces.filter((s) => s.name.toLowerCase().includes(q));
  const matchedChats = spaces.flatMap((space) =>
    space.conversations
      .filter((c) => c.title.toLowerCase().includes(q))
      .map((conversation) => ({ space, conversation })),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Search</DialogTitle>
        <Input
          autoFocus
          placeholder="Search spaces and chats…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="-mx-2 max-h-80 overflow-y-auto">
          {matchedSpaces.map((space) => {
            const Icon = spaceKindMeta[space.kind].icon;
            return (
              <Link
                key={space.id}
                to="/spaces/$spaceId"
                params={{ spaceId: space.id }}
                onClick={close}
                className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent"
              >
                <Icon className="size-4 text-muted-foreground" />
                {space.name}
              </Link>
            );
          })}
          {matchedChats.map(({ space, conversation }) => (
            <Link
              key={conversation.id}
              to="/spaces/$spaceId/chat/$chatId"
              params={{ spaceId: space.id, chatId: conversation.id }}
              onClick={close}
              className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent"
            >
              <MessageSquare className="size-4 text-muted-foreground" />
              <span className="truncate">{conversation.title}</span>
              <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                {space.name}
              </span>
            </Link>
          ))}
          {matchedSpaces.length + matchedChats.length === 0 && (
            <p className="px-2 py-6 text-center text-muted-foreground">
              No results
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
