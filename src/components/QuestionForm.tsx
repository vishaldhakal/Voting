"use client";

import { useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Loader2, MessageSquarePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const MAX_LENGTH = 500;

interface QuestionFormProps {
  onAddQuestion: (question: string) => Promise<boolean>;
  askingAs?: string;
  disabled?: boolean;
}

export default function QuestionForm({
  onAddQuestion,
  askingAs,
  disabled = false,
}: QuestionFormProps) {
  const [question, setQuestion] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const trimmed = question.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed || isSubmitting) return;
    setIsSubmitting(true);
    const ok = await onAddQuestion(trimmed);
    setIsSubmitting(false);
    if (ok) {
      setQuestion("");
      setIsOpen(false);
    }
  };

  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={setIsOpen}>
      {/* Bottom bar with the button that opens the form */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-white/90 px-4 pt-3 backdrop-blur pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-2xl">
          <DialogPrimitive.Trigger asChild>
            <Button
              disabled={disabled}
              className="h-12 w-full rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 text-base font-semibold text-white shadow-md hover:from-blue-700 hover:to-purple-700 disabled:from-gray-200 disabled:to-gray-200 disabled:text-gray-600 disabled:opacity-100"
            >
              <MessageSquarePlus className="h-5 w-5" />
              {disabled ? "Questions are closed for now" : "Ask a question"}
            </Button>
          </DialogPrimitive.Trigger>
        </div>
      </div>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        {/*
          On phones the form sits at the top of the screen, so the keyboard
          never covers the text box or the send button. From the sm
          breakpoint up it is a normal centred dialog.
        */}
        <DialogPrimitive.Content className="fixed inset-x-0 top-0 z-50 w-full rounded-b-2xl bg-white pt-[env(safe-area-inset-top)] shadow-xl outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-4 sm:inset-x-auto sm:left-1/2 sm:top-1/2 sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:pt-0 sm:data-[state=open]:slide-in-from-top-0">
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-4 p-4 sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <DialogPrimitive.Title className="text-lg font-semibold text-gray-900">
                  Ask a question
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-0.5 text-sm text-gray-500">
                  {askingAs ? `Posting as ${askingAs}` : "Others can vote on it"}
                </DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close
                className="-mr-1 -mt-1 rounded-full p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </DialogPrimitive.Close>
            </div>

            <div>
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Type your question"
                maxLength={MAX_LENGTH}
                rows={4}
                autoFocus
                className="block w-full resize-none rounded-xl border border-gray-300 bg-white px-4 py-3 text-base leading-relaxed text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                required
              />
              <p className="mt-1.5 text-right text-xs text-gray-400">
                {question.length}/{MAX_LENGTH}
              </p>
            </div>

            <div className="flex gap-3">
              <DialogPrimitive.Close asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 flex-1 rounded-xl text-base"
                >
                  Cancel
                </Button>
              </DialogPrimitive.Close>
              <Button
                type="submit"
                disabled={!trimmed || isSubmitting}
                className="h-11 flex-[2] rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 text-base font-semibold text-white hover:from-blue-700 hover:to-purple-700"
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSubmitting ? "Sending" : "Send question"}
              </Button>
            </div>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
