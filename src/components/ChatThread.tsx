import React, { useEffect, useRef } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import type { ChatMessage, Customer } from '../types/wopy';
import {
  type ChatLoadingStatus,
  INITIAL_CHAT_STATUS,
} from '../utils/chatStatusLogic';
import {
  ChatBulkPricePreviewCard,
  ChatClientHistoryCard,
  ChatCollectionReminderCard,
  ChatCriticalStockAlertCard,
  ChatDailyFinancialReportCard,
  ChatDebtActionCard,
  ChatDebtorsRankingCard,
  ChatInventoryStockCard,
  ChatNoteItemsAddedCard,
  ChatPendingDebtsCard,
  ChatSaleCompletedCard,
} from './ChatActionCards';
import { CustomerCard } from './CustomerCard';

interface ChatThreadProps {
  messages: ChatMessage[];
  customers: Customer[];
  userName: string;
  isSending: boolean;
  loadingStatus?: ChatLoadingStatus;
  onSelectCustomer: (customer: Customer) => void;
  onOpenCustomerById?: (clientId?: string) => void;
  onOpenLibreta?: () => void;
  onOpenInventory?: () => void;
  onOpenNotas?: () => void;
  onApplyBulkPrice?: (
    updates: Array<{ productId: string; newPriceUsd: number }>
  ) => Promise<void>;
}

export const ChatThread: React.FC<ChatThreadProps> = ({
  messages,
  customers,
  userName,
  isSending,
  loadingStatus = INITIAL_CHAT_STATUS,
  onSelectCustomer,
  onOpenCustomerById,
  onOpenLibreta,
  onOpenInventory,
  onOpenNotas,
  onApplyBulkPrice,
}) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isSending]);

  if (messages.length === 0) {
    return (
      <main
        className="flex flex-1 flex-col items-center justify-center px-6 text-center"
        data-testid="empty-chat-state"
      >
        <h1 className="max-w-[280px] text-balance text-[21px] font-medium leading-[1.35] tracking-[-0.015em] text-[#18181B] dark:text-[#F4F4F5] sm:max-w-md sm:text-[24px]">
          ¿En qué te puedo ayudar hoy, {userName}?
        </h1>
      </main>
    );
  }

  return (
    <main
      className="flex-1 overflow-y-auto px-4 pt-3 pb-4"
      data-testid="chat-thread"
    >
      <div className="mx-auto flex w-full max-w-2xl flex-col space-y-5">
        {messages.map((msg) => {
          if (msg.role === 'user') {
            return (
              <div key={msg.id} className="flex justify-end">
                <div
                  data-testid="user-message-bubble"
                  className="max-w-[82%] rounded-2xl border-none bg-white px-4 py-2.5 text-[15.5px] leading-[1.45] text-[#18181B] shadow-sm dark:bg-[#19191F] dark:text-[#F4F4F5] sm:max-w-[75%]"
                >
                  {msg.attachment && (
                    <div className="mb-2 overflow-hidden rounded-xl border border-black/5">
                      <img
                        src={msg.attachment.dataUrl}
                        alt={msg.attachment.name}
                        className="max-h-48 w-full object-cover"
                      />
                    </div>
                  )}
                  {msg.text && (
                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                  )}
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className="flex flex-col items-start">
              <div
                className={`max-w-[94%] text-[15.5px] leading-[1.55] whitespace-pre-wrap break-words ${
                  msg.isError
                    ? 'text-[#B91C1C] dark:text-[#FCA5A5]'
                    : 'text-[#18181B] dark:text-[#F4F4F5]'
                }`}
              >
                {msg.text}
              </div>

              {msg.actions?.map((action, idx) => {
                const key = `${msg.id}_act_${idx}`;

                if (action.type === 'customer_created' && action.customer) {
                  const liveCustomer =
                    customers.find((c) => c.id === action.customer?.id) ||
                    action.customer;
                  return (
                    <div key={key} className="w-full max-w-[340px]">
                      {action.caption && (
                        <p className="mt-4 text-[15.5px] leading-[1.55] text-[#18181B] dark:text-[#F4F4F5]">
                          {action.caption}
                        </p>
                      )}
                      <CustomerCard
                        customer={liveCustomer}
                        onOpen={onSelectCustomer}
                      />
                      {action.afterText && (
                        <p className="mt-4 text-[15.5px] leading-[1.55] text-[#18181B] dark:text-[#F4F4F5]">
                          {action.afterText}
                        </p>
                      )}
                    </div>
                  );
                }

                if (
                  (action.type === 'debt_created' ||
                    action.type === 'debt_updated' ||
                    action.type === 'account_status') &&
                  action.debtCard
                ) {
                  const cardTitle =
                    action.type === 'debt_created'
                      ? 'Nueva deuda'
                      : action.type === 'debt_updated'
                        ? 'Deuda actualizada'
                        : 'Estado de cuenta';

                  const cardTestId =
                    action.type === 'debt_created'
                      ? 'chat-new-debt-card'
                      : action.type === 'debt_updated'
                        ? 'chat-updated-debt-card'
                        : 'chat-account-status-card';

                  return (
                    <div key={key} className="w-full max-w-[340px]">
                      {action.caption && (
                        <p className="mt-4 text-[15.5px] leading-[1.55] text-[#18181B] dark:text-[#F4F4F5]">
                          {action.caption}
                        </p>
                      )}
                      <ChatDebtActionCard
                        title={cardTitle}
                        payload={action.debtCard}
                        testId={cardTestId}
                        onOpen={() => onOpenLibreta?.()}
                      />
                      {action.afterText && (
                        <p className="mt-4 text-[15.5px] leading-[1.55] text-[#18181B] dark:text-[#F4F4F5]">
                          {action.afterText}
                        </p>
                      )}
                    </div>
                  );
                }

                if (
                  action.type === 'pending_debts_summary' &&
                  action.pendingDebts
                ) {
                  return (
                    <div key={key} className="w-full max-w-[340px]">
                      {action.caption && (
                        <p className="mt-4 text-[15.5px] leading-[1.55] text-[#18181B] dark:text-[#F4F4F5]">
                          {action.caption}
                        </p>
                      )}
                      <ChatPendingDebtsCard
                        entries={action.pendingDebts}
                        onOpen={() => onOpenLibreta?.()}
                      />
                      {action.afterText && (
                        <p className="mt-4 text-[15.5px] leading-[1.55] text-[#18181B] dark:text-[#F4F4F5]">
                          {action.afterText}
                        </p>
                      )}
                    </div>
                  );
                }

                if (action.type === 'client_history' && action.historyCard) {
                  return (
                    <div key={key} className="w-full max-w-[350px]">
                      {action.caption && (
                        <p className="mt-4 text-[15.5px] leading-[1.55] text-[#18181B] dark:text-[#F4F4F5]">
                          {action.caption}
                        </p>
                      )}
                      <ChatClientHistoryCard
                        payload={action.historyCard}
                        onOpen={() =>
                          onOpenCustomerById?.(action.historyCard?.clientId)
                        }
                      />
                      {action.afterText && (
                        <p className="mt-4 text-[15.5px] leading-[1.55] text-[#18181B] dark:text-[#F4F4F5]">
                          {action.afterText}
                        </p>
                      )}
                    </div>
                  );
                }

                if (
                  action.type === 'collection_reminder' &&
                  action.collectionReminder
                ) {
                  return (
                    <div key={key} className="w-full max-w-[350px]">
                      <ChatCollectionReminderCard
                        payload={action.collectionReminder}
                      />
                    </div>
                  );
                }

                if (
                  action.type === 'debtors_ranking' &&
                  action.debtorsRanking
                ) {
                  return (
                    <div key={key} className="w-full max-w-[350px]">
                      <ChatDebtorsRankingCard
                        payload={action.debtorsRanking}
                        onOpenLibreta={() => onOpenLibreta?.()}
                      />
                    </div>
                  );
                }

                if (
                  action.type === 'inventory_stock_detail' &&
                  action.inventoryDetail
                ) {
                  return (
                    <div key={key} className="w-full max-w-[350px]">
                      <ChatInventoryStockCard
                        payload={action.inventoryDetail}
                        onOpenInventory={() => onOpenInventory?.()}
                      />
                    </div>
                  );
                }

                if (
                  action.type === 'bulk_price_preview' &&
                  action.bulkPricePreview
                ) {
                  return (
                    <div key={key} className="w-full max-w-[350px]">
                      <ChatBulkPricePreviewCard
                        payload={action.bulkPricePreview}
                        onApply={async (updates) => {
                          if (onApplyBulkPrice) {
                            await onApplyBulkPrice(updates);
                          }
                        }}
                      />
                    </div>
                  );
                }

                if (action.type === 'sale_completed' && action.saleCompleted) {
                  return (
                    <div key={key} className="w-full max-w-[350px]">
                      <ChatSaleCompletedCard
                        payload={action.saleCompleted}
                        onOpenCustomer={() =>
                          onOpenCustomerById?.(action.saleCompleted?.clientId)
                        }
                      />
                    </div>
                  );
                }

                if (
                  action.type === 'daily_financial_report' &&
                  action.dailyFinancialReport
                ) {
                  return (
                    <div key={key} className="w-full max-w-[350px]">
                      <ChatDailyFinancialReportCard
                        payload={action.dailyFinancialReport}
                        onOpenLibreta={() => onOpenLibreta?.()}
                      />
                    </div>
                  );
                }

                if (
                  action.type === 'critical_stock_alert' &&
                  action.criticalStockAlert
                ) {
                  return (
                    <div key={key} className="w-full max-w-[350px]">
                      <ChatCriticalStockAlertCard
                        payload={action.criticalStockAlert}
                      />
                    </div>
                  );
                }

                if (
                  action.type === 'note_items_added' &&
                  action.noteItemsAdded
                ) {
                  return (
                    <div key={key} className="w-full max-w-[350px]">
                      <ChatNoteItemsAddedCard
                        payload={action.noteItemsAdded}
                        onOpenNotas={() => onOpenNotas?.()}
                      />
                    </div>
                  );
                }

                return null;
              })}
            </div>
          );
        })}

        {isSending && (
          <div className="flex items-start py-1" aria-live="polite">
            <div
              data-testid="chat-status-badge"
              data-phase={loadingStatus.phase}
              className="inline-flex items-center gap-2 rounded-full border border-[#1C1C1C] bg-white px-3.5 py-1.5 text-[13px] font-medium text-[#3F3F46] shadow-[0_2px_8px_rgba(20,10,30,0.06)] dark:border-white/20 dark:bg-[#1C1B22] dark:text-[#E4E4E7]"
            >
              {loadingStatus.phase === 'database' ? (
                <Loader2
                  className="h-3.5 w-3.5 shrink-0 animate-spin text-[#7C5CFC]"
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
              ) : (
                <Sparkles
                  className="h-3.5 w-3.5 shrink-0 animate-pulse text-[#7C5CFC]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              )}
              <span>{loadingStatus.label}</span>
            </div>
          </div>
        )}

        <div ref={bottomRef} className="h-1" />
      </div>
    </main>
  );
};
